import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { DataSource, EntityManager, In, MoreThan, Repository } from 'typeorm';
import { CrearGrupoDto, DuracionVinculo } from './dto/crear-grupo.dto';
import { Grupo } from './grupo.entity';
import { Invitacion } from './invitacion.entity';
import { Quedada } from '../quedadas/quedada.entity';
import { Respuesta } from '../quedadas/respuesta.entity';
import { Miembro } from './miembro.entity';
import { esPersona, laOtra, nombreParaMi } from './persona';
import { AvisosService } from '../avisos/avisos.service';
import { Usuaria } from '../usuarias/usuaria.entity';

const MAX_GRUPOS_CREADOS = 20;
const DIAS_INVITACION = 7;
const PALETA = [
  '#DDF4EF',
  '#FFE1D6',
  '#E4E1F7',
  '#FFF1C9',
  '#D9ECFF',
  '#F6DDEB',
];

// Calcula cuándo caduca un grupo creado ahora
export function calcularCaducidad(
  duracion: DuracionVinculo,
  desde = new Date(),
) {
  const fecha = new Date(desde);
  switch (duracion) {
    case DuracionVinculo.SEMANA:
      fecha.setDate(fecha.getDate() + 7);
      break;
    case DuracionVinculo.MES:
      fecha.setMonth(fecha.getMonth() + 1);
      break;
    case DuracionVinculo.TRES_MESES:
      fecha.setMonth(fecha.getMonth() + 3);
      break;
    case DuracionVinculo.SEIS_MESES:
      fecha.setMonth(fecha.getMonth() + 6);
      break;
    case DuracionVinculo.ANIO:
      fecha.setFullYear(fecha.getFullYear() + 1);
      break;
  }
  return fecha;
}

@Injectable()
export class GruposService {
  constructor(
    @InjectRepository(Grupo) private readonly grupos: Repository<Grupo>,
    @InjectRepository(Miembro) private readonly miembros: Repository<Miembro>,
    @InjectRepository(Invitacion)
    private readonly invitaciones: Repository<Invitacion>,
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
    private readonly avisosService: AvisosService,
  ) {}

  // ---------- Grupos ----------

  // El grupo solo si la usuaria es miembro y no ha caducado (lo usa MiembroGuard)
  buscarComoMiembro(grupoId: string, usuariaId: string) {
    return this.grupos.findOne({
      where: {
        id: grupoId,
        caducaEn: MoreThan(new Date()),
        miembros: { usuariaId },
      },
    });
  }

  // Mis grupos que siguen activos
  async listarMios(usuariaId: string) {
    // 1) Los grupos activos en los que estoy yo
    const grupos = await this.grupos.find({
      where: { miembros: { usuariaId }, caducaEn: MoreThan(new Date()) },
      order: { caducaEn: 'ASC' },
    });
    if (grupos.length === 0) {
      return [];
    }

    // 2) Cuántas personas tiene cada uno, en una sola consulta:
    //    SELECT "grupoId", COUNT(*) FROM miembros WHERE ... GROUP BY "grupoId"
    const cuentas = await this.miembros
      .createQueryBuilder('miembro')
      .select('miembro.grupoId', 'grupoId')
      .addSelect('COUNT(*)::int', 'total')
      .where('miembro.grupoId IN (:...ids)', { ids: grupos.map((g) => g.id) })
      .groupBy('miembro.grupoId')
      .getRawMany<{ grupoId: string; total: number }>();
    const totales = new Map(cuentas.map((c) => [c.grupoId, c.total]));

    // 3) El color que he elegido yo para cada uno (si he elegido)
    const mios = await this.miembros.find({
      where: { usuariaId, grupoId: In(grupos.map((g) => g.id)) },
    });
    const colores = new Map(mios.map((m) => [m.grupoId, m.color]));

    // 4) En los vínculos de dos, quién es la otra persona (para su nombre)
    const deDos = await this.miembros.find({
      where: { grupoId: In(grupos.filter(esPersona).map((g) => g.id)) },
      relations: { usuaria: true },
    });

    return grupos.map((g) =>
      this.resumen(
        { ...g, numMiembros: totales.get(g.id) ?? 0 },
        usuariaId,
        colores.get(g.id),
        deDos.filter((m) => m.grupoId === g.id),
      ),
    );
  }

  async crear(usuariaId: string, datos: CrearGrupoDto) {
    const creados = await this.grupos.countBy({
      creadoraId: usuariaId,
      caducaEn: MoreThan(new Date()),
    });
    if (creados >= MAX_GRUPOS_CREADOS) {
      throw new BadRequestException(
        `Puedes crear como máximo ${MAX_GRUPOS_CREADOS} grupos activos`,
      );
    }

    // Transacción: el grupo y su primer miembro (la creadora) van juntos
    const grupo = await this.dataSource.transaction(async (bd) => {
      const nuevo = await bd.save(Grupo, {
        nombre: datos.nombre,
        color: datos.color ?? PALETA[creados % PALETA.length],
        maxPersonas: datos.maxPersonas,
        caducaEn: calcularCaducidad(datos.duracion),
        creadoraId: usuariaId,
      });
      await bd.insert(Miembro, { grupoId: nuevo.id, usuariaId });
      return nuevo;
    });
    return this.resumen({ ...grupo, numMiembros: 1 }, usuariaId);
  }

  // Detalle de un grupo: de los miembros solo se muestra el nombre
  async detalle(grupo: Grupo, usuariaId: string) {
    const miembros = await this.miembros.find({
      where: { grupoId: grupo.id },
      relations: { usuaria: true },
    });
    return {
      ...this.resumen(
        { ...grupo, numMiembros: miembros.length },
        usuariaId,
        miembros.find((m) => m.usuariaId === usuariaId)?.color,
        miembros,
      ),
      miembros: miembros
        .map((m) => ({
          nombre: m.usuaria.nombre,
          esCreadora: m.usuariaId === grupo.creadoraId,
          soyYo: m.usuariaId === usuariaId,
        }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre)),
    };
  }

  // Mi color para este grupo: solo cambia cómo lo veo yo
  async cambiarMiColor(grupo: Grupo, usuariaId: string, color: string) {
    await this.miembros.update({ grupoId: grupo.id, usuariaId }, { color });
    return this.detalle(grupo, usuariaId);
  }

  // Alarga la vida del grupo desde hoy (solo la creadora)
  async renovar(grupo: Grupo, usuariaId: string, duracion: DuracionVinculo) {
    const caducaEn = calcularCaducidad(duracion);
    await this.grupos.update(grupo.id, { caducaEn });
    // Los avisos de "caduca pronto" ya no son verdad
    await this.avisosService.olvidarCaducidad(grupo.id);
    return this.detalle({ ...grupo, caducaEn }, usuariaId);
  }

  // Al borrar el grupo, CASCADE borra sus miembros, invitaciones y quedadas
  async borrar(grupo: Grupo) {
    await this.grupos.delete(grupo.id);
  }

  async salir(grupo: Grupo, usuariaId: string) {
    if (grupo.creadoraId === usuariaId) {
      throw new BadRequestException(
        'La creadora no puede salir del grupo, pero puede borrarlo',
      );
    }
    // Al salir se borra todo lo suyo en ese grupo, de una vez
    await this.dataSource.transaction(async (bd) => {
      // sus respuestas a las quedadas del grupo (y así se liberan sus franjas)
      await bd
        .createQueryBuilder()
        .delete()
        .from(Respuesta)
        .where('"usuariaId" = :usuariaId', { usuariaId })
        .andWhere(
          '"quedadaId" IN (SELECT id FROM quedadas WHERE "grupoId" = :grupoId)',
          {
            grupoId: grupo.id,
          },
        )
        .execute();
      // las quedadas que había propuesto ella
      await bd.delete(Quedada, { grupoId: grupo.id, proponenteId: usuariaId });
      await bd.delete(Miembro, { grupoId: grupo.id, usuariaId });
    });
  }

  // ---------- Invitaciones ----------

  async crearInvitacion(grupo: Grupo) {
    // Caduca a los 7 días, o antes si el grupo caduca antes
    const enUnaSemana = new Date(
      Date.now() + DIAS_INVITACION * 24 * 3600 * 1000,
    );
    const caducaEn =
      grupo.caducaEn < enUnaSemana ? grupo.caducaEn : enUnaSemana;

    const invitacion = await this.invitaciones.save({
      // 32 bytes aleatorios -> 43 caracteres. Imposible de adivinar.
      codigo: randomBytes(32).toString('base64url'),
      caducaEn,
      grupoId: grupo.id,
    });
    return this.verInvitacion(invitacion);
  }

  // Las invitaciones del grupo que todavía se pueden usar
  async listarInvitaciones(grupo: Grupo) {
    const invitaciones = await this.invitaciones.find({
      where: {
        grupoId: grupo.id,
        anulada: false,
        caducaEn: MoreThan(new Date()),
      },
      order: { caducaEn: 'DESC' },
    });
    return invitaciones.map((i) => this.verInvitacion(i));
  }

  async anularInvitacion(grupo: Grupo, invitacionId: string) {
    const resultado = await this.invitaciones.update(
      { id: invitacionId, grupoId: grupo.id },
      { anulada: true },
    );
    if (!resultado.affected) {
      throw new NotFoundException('Invitación no encontrada');
    }
  }

  // Lo que ve alguien al abrir el enlace, antes de unirse
  async verGrupoDeInvitacion(codigo: string, usuariaId: string) {
    const invitacion = await this.buscarInvitacionValida(codigo);
    const grupo = await this.grupos.findOne({
      where: { id: invitacion.grupoId },
      relations: { creadora: true },
    });
    const numMiembros = await this.miembros.countBy({
      grupoId: invitacion.grupoId,
    });
    const yaSoyMiembro = await this.miembros.existsBy({
      grupoId: invitacion.grupoId,
      usuariaId,
    });
    return {
      grupo: {
        nombre: grupo!.nombre,
        color: grupo!.color,
        creadora: grupo!.creadora.nombre,
        numMiembros,
        maxPersonas: grupo!.maxPersonas,
      },
      yaSoyMiembro,
    };
  }

  async unirse(codigo: string, usuariaId: string) {
    return this.unirseA(codigo, () => Promise.resolve(usuariaId));
  }

  // Entrar sin cuenta: en la misma transacción se comprueba la invitación,
  // se crea la invitada (solo con su nombre) y se une al grupo. Así nunca
  // queda una invitada suelta, sin grupo.
  async unirseComoInvitada(codigo: string, nombre: string) {
    let invitadaId = '';
    const { grupoId } = await this.unirseA(codigo, async (bd) => {
      const invitada = await bd.save(Usuaria, { nombre, email: null });
      invitadaId = invitada.id;
      return invitada.id;
    });
    return { grupoId, invitadaId };
  }

  // Lo común a las dos formas de unirse. "quien" da el id de la usuaria;
  // para una invitada, la crea. Si después algo falla (grupo completo...),
  // la transacción lo deshace todo, también la invitada recién creada.
  private async unirseA(
    codigo: string,
    quien: (bd: EntityManager) => Promise<string>,
  ) {
    // Transacción con bloqueo: si dos personas se unen a la vez al
    // último hueco libre, la segunda espera y ve que ya está completo.
    const resultado = await this.dataSource.transaction(async (bd) => {
      const invitacion = await this.buscarInvitacionValida(
        codigo,
        bd.getRepository(Invitacion),
      );
      const grupo = await bd.findOne(Grupo, {
        where: { id: invitacion.grupoId },
        lock: { mode: 'pessimistic_write' },
      });
      const grupoId = grupo!.id;
      const usuariaId = await quien(bd);

      if (await bd.existsBy(Miembro, { grupoId, usuariaId })) {
        return { grupoId, usuariaId, nueva: false }; // ya estaba
      }
      const numMiembros = await bd.countBy(Miembro, { grupoId });
      if (numMiembros >= grupo!.maxPersonas) {
        throw new ConflictException('El grupo está completo');
      }
      await bd.insert(Miembro, { grupoId, usuariaId });
      return { grupoId, usuariaId, nueva: true };
    });
    // Fuera de la transacción: el aviso no debe bloquear la tabla
    if (resultado.nueva) {
      await this.avisosService.alUnirse(resultado.grupoId, resultado.usuariaId);
    }
    return { grupoId: resultado.grupoId };
  }

  // ---------- Ayudantes ----------

  // Una invitación que existe, no está anulada, no ha caducado
  // y cuyo grupo sigue activo. Si no, siempre el mismo error.
  private async buscarInvitacionValida(
    codigo: string,
    repositorio = this.invitaciones,
  ) {
    const ahora = new Date();
    const invitacion = await repositorio.findOne({
      where: {
        codigo,
        anulada: false,
        caducaEn: MoreThan(ahora),
        grupo: { caducaEn: MoreThan(ahora) },
      },
    });
    if (!invitacion) {
      throw new NotFoundException('La invitación no es válida o ha caducado');
    }
    return invitacion;
  }

  private verInvitacion(invitacion: Invitacion) {
    return {
      id: invitacion.id,
      enlace: `${this.config.getOrThrow<string>('APP_URL')}/unirse/${invitacion.codigo}`,
      caducaEn: invitacion.caducaEn,
    };
  }

  private resumen(
    grupo: Grupo & { numMiembros?: number },
    usuariaId: string,
    miColor?: string | null,
    miembros: Miembro[] = [],
  ) {
    return {
      id: grupo.id,
      nombre: nombreParaMi(grupo, miembros, usuariaId),
      esPersona: esPersona(grupo),
      // En un vínculo de dos: la otra persona ha entrado sin cuenta
      sinCuenta:
        esPersona(grupo) && laOtra(miembros, usuariaId)?.email === null,
      color: miColor ?? grupo.color, // el mío, si he elegido uno
      maxPersonas: grupo.maxPersonas,
      numMiembros: grupo.numMiembros,
      caducaEn: grupo.caducaEn,
      soyCreadora: grupo.creadoraId === usuariaId,
    };
  }
}
