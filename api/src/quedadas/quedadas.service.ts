import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  FindOptionsWhere,
  In,
  MoreThan,
  MoreThanOrEqual,
  Not,
  Repository,
} from 'typeorm';
import { AvisosService } from '../avisos/avisos.service';
import { Grupo } from '../grupos/grupo.entity';
import { Miembro } from '../grupos/miembro.entity';
import { nombreParaMi } from '../grupos/persona';
import { cabeEnUnHueco, sumarDias } from '../huecos/calcular-huecos';
import { HuecosService } from '../huecos/huecos.service';
import { ahoraEnMadrid } from '../huecos/zona-horaria';
import { CrearQuedadaDto } from './dto/crear-quedada.dto';
import { Quedada } from './quedada.entity';
import { Respuesta, ValorRespuesta } from './respuesta.entity';

// Las quedadas pasadas se muestran durante 3 meses (unos 92 días)
const DIAS_PASADAS = 92;

// Momento de pared de Madrid como número comparable: fecha y minuto
function instante(fecha: string, minuto: number) {
  return `${fecha} ${String(minuto).padStart(4, '0')}`;
}

@Injectable()
export class QuedadasService {
  constructor(
    @InjectRepository(Quedada) private readonly quedadas: Repository<Quedada>,
    @InjectRepository(Respuesta)
    private readonly respuestas: Repository<Respuesta>,
    private readonly huecosService: HuecosService,
    private readonly avisosService: AvisosService,
    private readonly dataSource: DataSource,
  ) {}

  // ---------- Proponer ----------

  async proponer(grupo: Grupo, yoId: string, datos: CrearQuedadaDto) {
    const { fecha, minutoInicio, duracionMinutos } = datos;
    if (minutoInicio + duracionMinutos > 1440) {
      throw new BadRequestException(
        'La quedada debe terminar como tarde a las 24:00',
      );
    }
    if (this.haEmpezado({ fecha, minutoInicio })) {
      throw new BadRequestException('Esa hora ya ha pasado');
    }
    // Se recalculan los huecos en el servidor: no nos fiamos de la app
    const huecos = await this.huecosService.huecosDelDia(grupo, fecha);
    if (!cabeEnUnHueco(huecos, minutoInicio, duracionMinutos)) {
      throw new BadRequestException('No es un hueco en el que podáis todas');
    }

    // La quedada y el "Voy" de quien la propone, juntos o ninguno
    const id = await this.dataSource.transaction(async (bd) => {
      const quedada = await bd.save(Quedada, {
        fecha,
        minutoInicio,
        duracionMinutos,
        lugar: datos.lugar ?? null,
        grupoId: grupo.id,
        proponenteId: yoId,
      });
      await bd.insert(Respuesta, {
        quedadaId: quedada.id,
        usuariaId: yoId,
        valor: ValorRespuesta.VOY,
      });
      return quedada.id;
    });
    await this.avisosService.alProponer(
      {
        id,
        grupoId: grupo.id,
        fecha,
        minutoInicio,
        duracionMinutos,
      } as Quedada,
      yoId,
    );
    const [creada] = await this.cargar({ id }, yoId);
    return creada;
  }

  // ---------- Responder y cancelar ----------

  async responder(quedada: Quedada, yoId: string, valor: ValorRespuesta) {
    if (this.haEmpezado(quedada)) {
      throw new BadRequestException('Esta quedada ya ha empezado');
    }
    if (quedada.proponenteId === yoId) {
      throw new BadRequestException(
        'Has propuesto esta quedada: si no puedes ir, cancélala',
      );
    }
    if (
      valor === ValorRespuesta.VOY &&
      (await this.voyAOtraALaVez(quedada, yoId))
    ) {
      throw new ConflictException('Ya vas a otra quedada a esa hora');
    }

    // save hace INSERT si no había respuesta y UPDATE si ya la había.
    // Con "No puedo", la franja deja de estar bloqueada sola: el bloqueo
    // se calcula a partir de los "Voy" que existen en cada momento.
    const antes = await this.respuestas.findOneBy({
      quedadaId: quedada.id,
      usuariaId: yoId,
    });
    await this.respuestas.save({
      quedadaId: quedada.id,
      usuariaId: yoId,
      valor,
    });
    // Se avisa a quien la propuso solo cuando cambia a "No puedo"
    if (valor === ValorRespuesta.NO_PUEDO && antes?.valor !== valor) {
      await this.avisosService.alNoPoder(quedada, yoId);
    }
    const [actualizada] = await this.cargar({ id: quedada.id }, yoId);
    return actualizada;
  }

  async cancelar(quedada: Quedada, yoId: string) {
    if (quedada.proponenteId !== yoId) {
      throw new ForbiddenException('Solo quien la propuso puede cancelarla');
    }
    if (this.haEmpezado(quedada)) {
      throw new BadRequestException('Esta quedada ya ha empezado');
    }
    await this.avisosService.alCancelar(quedada, yoId);
    await this.quedadas.delete(quedada.id); // CASCADE borra las respuestas
  }

  // Una quedada, para su pantalla de detalle
  async detalle(quedada: Quedada, yoId: string) {
    const [vista] = await this.cargar({ id: quedada.id }, yoId);
    return vista;
  }

  // Solo quien la propuso puede cambiar el lugar, y antes de que empiece
  async cambiarLugar(quedada: Quedada, yoId: string, lugar: string) {
    if (quedada.proponenteId !== yoId) {
      throw new ForbiddenException(
        'Solo quien la propuso puede cambiar el lugar',
      );
    }
    if (this.haEmpezado(quedada)) {
      throw new BadRequestException('Esta quedada ya ha empezado');
    }
    await this.quedadas.update(quedada.id, { lugar: lugar || null });
    return this.detalle(quedada, yoId);
  }

  // ---------- Listas ----------

  // Las quedadas que aún no han terminado de un grupo
  async delGrupo(grupo: Grupo, yoId: string) {
    const quedadas = await this.cargar(
      { grupoId: grupo.id, fecha: MoreThanOrEqual(ahoraEnMadrid().fecha) },
      yoId,
    );
    return quedadas.filter((q) => !this.haTerminado(q));
  }

  // La pestaña Quedadas: de todos mis grupos activos
  async misQuedadas(yoId: string) {
    const desde = sumarDias(ahoraEnMadrid().fecha, -DIAS_PASADAS);
    // Primero mis grupos activos. (Si filtrásemos por "miembros" en la misma
    // consulta, TypeORM cargaría solo mi fila y no al resto del grupo.)
    const misGrupos = await this.dataSource.getRepository(Miembro).find({
      select: { grupoId: true },
      where: { usuariaId: yoId, grupo: { caducaEn: MoreThan(new Date()) } },
    });
    const todas = await this.cargar(
      {
        fecha: MoreThanOrEqual(desde),
        grupoId: In(misGrupos.map((m) => m.grupoId)),
      },
      yoId,
    );

    const pasadas = todas.filter((q) => this.haTerminado(q)).reverse();
    const siguientes = todas.filter((q) => !this.haTerminado(q));
    return {
      // aún no he respondido y todavía puedo hacerlo
      pendientes: siguientes.filter(
        (q) => q.miRespuesta === null && !this.haEmpezado(q),
      ),
      // ya he respondido (o ya ha empezado)
      proximas: siguientes.filter(
        (q) => q.miRespuesta !== null || this.haEmpezado(q),
      ),
      pasadas,
    };
  }

  // ---------- Ayudantes ----------

  // Carga quedadas con todo lo necesario y las prepara para la app
  private async cargar(where: FindOptionsWhere<Quedada>, yoId: string) {
    const quedadas = await this.quedadas.find({
      where,
      relations: {
        grupo: { miembros: { usuaria: true } },
        proponente: true,
        respuestas: { usuaria: true },
      },
      order: { fecha: 'ASC', minutoInicio: 'ASC' },
    });
    return quedadas.map((q) => this.vista(q, yoId));
  }

  // Lo que ve la app de una quedada: solo nombres, nunca emails ni horarios
  private vista(q: Quedada, yoId: string) {
    const nombres = (valor: ValorRespuesta) =>
      q.respuestas
        .filter((r) => r.valor === valor)
        .map((r) => r.usuaria.nombre)
        .sort((a, b) => a.localeCompare(b));
    const van = nombres(ValorRespuesta.VOY);
    return {
      id: q.id,
      grupo: {
        id: q.grupo.id,
        nombre: nombreParaMi(q.grupo, q.grupo.miembros, yoId),
        // el color con el que yo veo el grupo, si he elegido uno
        color:
          q.grupo.miembros.find((m) => m.usuariaId === yoId)?.color ??
          q.grupo.color,
      },
      fecha: q.fecha,
      minutoInicio: q.minutoInicio,
      duracionMinutos: q.duracionMinutos,
      lugar: q.lugar,
      propuestaPor: q.proponente.nombre,
      soyProponente: q.proponenteId === yoId,
      miRespuesta:
        q.respuestas.find((r) => r.usuariaId === yoId)?.valor ?? null,
      van,
      noPueden: nombres(ValorRespuesta.NO_PUEDO),
      // Cada miembro del grupo con su respuesta (o null si no ha contestado)
      personas: q.grupo.miembros
        .map((m) => ({
          nombre: m.usuaria.nombre,
          soyYo: m.usuariaId === yoId,
          respuesta:
            q.respuestas.find((r) => r.usuariaId === m.usuariaId)?.valor ??
            null,
        }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre)),
      sale: van.length >= 2, // "sale" si van al menos 2 personas
      empezada: this.haEmpezado(q), // ya no se puede responder ni cambiar
    };
  }

  // ¿Ya digo "Voy" a otra quedada que se solapa con esta?
  private async voyAOtraALaVez(quedada: Quedada, yoId: string) {
    const otras = await this.respuestas.find({
      where: {
        usuariaId: yoId,
        valor: ValorRespuesta.VOY,
        quedadaId: Not(quedada.id),
        quedada: {
          fecha: quedada.fecha,
          grupo: { caducaEn: MoreThan(new Date()) },
        },
      },
      relations: { quedada: true },
    });
    const fin = quedada.minutoInicio + quedada.duracionMinutos;
    // Dos intervalos se solapan si cada uno empieza antes de que acabe el otro
    return otras.some(
      ({ quedada: o }) =>
        o.minutoInicio < fin &&
        quedada.minutoInicio < o.minutoInicio + o.duracionMinutos,
    );
  }

  private haEmpezado(q: { fecha: string; minutoInicio: number }) {
    const ahora = ahoraEnMadrid();
    return (
      instante(q.fecha, q.minutoInicio) <= instante(ahora.fecha, ahora.minuto)
    );
  }

  private haTerminado(q: {
    fecha: string;
    minutoInicio: number;
    duracionMinutos: number;
  }) {
    const ahora = ahoraEnMadrid();
    return (
      instante(q.fecha, q.minutoInicio + q.duracionMinutos) <=
      instante(ahora.fecha, ahora.minuto)
    );
  }
}
