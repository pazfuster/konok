import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, DataSource, In, MoreThanOrEqual, Repository } from 'typeorm';
import {
  baseDeLaSemana,
  lunesDeLaSemana,
  SEMANAS,
  sumarDias,
} from '../huecos/calcular-huecos';
import { ahoraEnMadrid } from '../huecos/zona-horaria';
import { Actividad } from './actividad.entity';
import { CambioSemana } from './cambio-semana.entity';
import { CambioDto } from './dto/cambios-semana.dto';
import { DisponibilidadDto } from './dto/disponibilidad.dto';
import { RotacionDto } from './dto/rotacion.dto';
import { CambiarActividadDto, CrearActividadDto } from './dto/actividad.dto';
import { FranjaDto } from './dto/guardar-franjas.dto';
import { FranjaOcupada } from './franja-ocupada.entity';
import { Usuaria } from '../usuarias/usuaria.entity';

const MAX_ACTIVIDADES = 20;

// Toda la lógica del horario. Cada método recibe el id de la usuaria
// que ha iniciado sesión y SOLO trabaja con sus propios datos.
@Injectable()
export class HorarioService {
  constructor(
    @InjectRepository(Actividad)
    private readonly actividades: Repository<Actividad>,
    @InjectRepository(FranjaOcupada)
    private readonly franjas: Repository<FranjaOcupada>,
    @InjectRepository(CambioSemana)
    private readonly cambios: Repository<CambioSemana>,
    @InjectRepository(Usuaria)
    private readonly usuarias: Repository<Usuaria>,
    private readonly dataSource: DataSource,
  ) {}

  // Mi horario completo: mis actividades, mi semana base, los cambios de
  // esta semana y las 3 siguientes, y mi disponibilidad
  async leer(usuariaId: string) {
    const esteLunes = lunesDeLaSemana(ahoraEnMadrid().fecha);
    const [actividades, franjas, cambios, yo] = await Promise.all([
      this.actividades.find({
        select: { id: true, nombre: true, color: true },
        where: { usuariaId },
        order: { nombre: 'ASC' },
      }),
      this.franjas.find({
        select: {
          base: true,
          diaSemana: true,
          minutoInicio: true,
          actividadId: true,
        },
        where: { usuariaId },
        order: { base: 'ASC', diaSemana: 'ASC', minutoInicio: 'ASC' },
      }),
      this.cambios.find({
        select: { fecha: true, minutoInicio: true, actividadId: true },
        where: { usuariaId, fecha: MoreThanOrEqual(esteLunes) },
        order: { fecha: 'ASC', minutoInicio: 'ASC' },
      }),
      this.usuarias.findOneByOrFail({ id: usuariaId }),
    ]);
    return {
      actividades,
      franjas,
      cambios,
      disponibilidad: {
        desde: yo.disponibleDesde,
        hasta: yo.disponibleHasta,
        pausada: yo.pausada,
      },
      // Cuántas semanas base se turnan y cuál toca esta semana
      rotacion: {
        numBases: yo.numBases,
        baseEstaSemana: yo.lunesBaseA
          ? baseDeLaSemana(yo.lunesBaseA, esteLunes, yo.numBases)
          : 0,
      },
    };
  }

  // Horario rotativo: cuántas bases se turnan y cuál toca esta semana.
  // Guardamos el lunes en el que "tocó la A" contando hacia atrás desde
  // hoy; con eso se sabe qué base toca cualquier semana.
  async cambiarRotacion(usuariaId: string, datos: RotacionDto) {
    if (datos.baseEstaSemana >= datos.numBases) {
      throw new BadRequestException('Esa semana base no existe');
    }
    const esteLunes = lunesDeLaSemana(ahoraEnMadrid().fecha);
    await this.dataSource.transaction(async (bd) => {
      await bd.update(Usuaria, usuariaId, {
        numBases: datos.numBases,
        lunesBaseA: sumarDias(esteLunes, -7 * datos.baseEstaSemana),
      });
      // Si quita bases (por ejemplo, de A/B/C a A/B), se borra lo pintado en ellas
      await bd
        .createQueryBuilder()
        .delete()
        .from(FranjaOcupada)
        .where('"usuariaId" = :usuariaId AND base >= :numBases', {
          usuariaId,
          numBases: datos.numBases,
        })
        .execute();
    });
    return this.leer(usuariaId);
  }

  // Guarda los cambios de una semana concreta ("solo esta semana").
  // Sustituyen a los que hubiera esa semana; la semana base no se toca.
  async guardarCambios(usuariaId: string, lunes: string, cambios: CambioDto[]) {
    const esValida =
      /^\d{4}-\d{2}-\d{2}$/.test(lunes) &&
      !isNaN(Date.parse(`${lunes}T00:00:00Z`)) &&
      lunesDeLaSemana(lunes) === lunes;
    if (!esValida) {
      throw new BadRequestException('La semana debe empezar en lunes');
    }
    const esteLunes = lunesDeLaSemana(ahoraEnMadrid().fecha);
    if (lunes < esteLunes || lunes > sumarDias(esteLunes, (SEMANAS - 1) * 7)) {
      throw new BadRequestException(
        'Solo se pueden cambiar esta semana y las 3 siguientes',
      );
    }
    // Los 7 días de esa semana
    const dias = new Set([0, 1, 2, 3, 4, 5, 6].map((d) => sumarDias(lunes, d)));
    if (cambios.some((c) => !dias.has(c.fecha))) {
      throw new BadRequestException('Algún cambio no es de esa semana');
    }
    const claves = new Set(cambios.map((c) => `${c.fecha}-${c.minutoInicio}`));
    if (claves.size !== cambios.length) {
      throw new BadRequestException('Hay cambios repetidos');
    }
    const usadas = cambios
      .map((c) => c.actividadId)
      .filter((id): id is string => id !== null);
    if (usadas.length > 0) {
      const mias = await this.actividades.countBy({
        usuariaId,
        id: In([...new Set(usadas)]),
      });
      if (mias !== new Set(usadas).size) {
        throw new BadRequestException('Alguna actividad no es tuya');
      }
    }

    await this.dataSource.transaction(async (bd) => {
      await bd.delete(CambioSemana, {
        usuariaId,
        fecha: Between(lunes, sumarDias(lunes, 6)),
      });
      if (cambios.length > 0) {
        await bd.insert(
          CambioSemana,
          cambios.map((c) => ({ ...c, usuariaId })),
        );
      }
      await bd.update(Usuaria, usuariaId, { horarioRevisadoEn: new Date() });
    });
    return this.leer(usuariaId);
  }

  async cambiarDisponibilidad(usuariaId: string, datos: DisponibilidadDto) {
    const yo = await this.usuarias.findOneByOrFail({ id: usuariaId });
    const desde = datos.desde ?? yo.disponibleDesde;
    const hasta = datos.hasta ?? yo.disponibleHasta;
    if (desde >= hasta) {
      throw new BadRequestException('«Desde» tiene que ser antes que «hasta»');
    }
    await this.usuarias.update(usuariaId, {
      disponibleDesde: desde,
      disponibleHasta: hasta,
      pausada: datos.pausada ?? yo.pausada,
    });
    return this.leer(usuariaId);
  }

  async crearActividad(usuariaId: string, datos: CrearActividadDto) {
    const cuantas = await this.actividades.countBy({ usuariaId });
    if (cuantas >= MAX_ACTIVIDADES) {
      throw new BadRequestException(
        `Puedes tener como máximo ${MAX_ACTIVIDADES} actividades`,
      );
    }
    const { id, nombre, color } = await this.actividades.save({
      ...datos,
      usuariaId,
    });
    return { id, nombre, color };
  }

  async cambiarActividad(
    usuariaId: string,
    id: string,
    datos: CambiarActividadDto,
  ) {
    const actividad = await this.buscarMiActividad(usuariaId, id);
    Object.assign(actividad, datos);
    const { nombre, color } = await this.actividades.save(actividad);
    return { id, nombre, color };
  }

  // Al borrar una actividad se borran también sus franjas (CASCADE)
  async borrarActividad(usuariaId: string, id: string) {
    const actividad = await this.buscarMiActividad(usuariaId, id);
    await this.actividades.remove(actividad);
  }

  // Sustituye todas las semanas base de una vez
  async guardarFranjas(usuariaId: string, franjas: FranjaDto[]) {
    // No puede haber dos actividades en la misma media hora de la misma base
    const claves = new Set(
      franjas.map((f) => `${f.base}-${f.diaSemana}-${f.minutoInicio}`),
    );
    if (claves.size !== franjas.length) {
      throw new BadRequestException('Hay franjas repetidas');
    }
    // Solo en las bases que tiene (si no rota, solo la A)
    const yo = await this.usuarias.findOneByOrFail({ id: usuariaId });
    if (franjas.some((f) => f.base >= yo.numBases)) {
      throw new BadRequestException('Esa semana base no existe');
    }

    // Solo se pueden usar actividades propias
    const misActividades = await this.actividades.find({
      select: { id: true },
      where: { usuariaId },
    });
    const misIds = new Set(misActividades.map((a) => a.id));
    if (franjas.some((f) => !misIds.has(f.actividadId))) {
      throw new BadRequestException('Alguna actividad no es tuya');
    }

    // Transacción: o se hacen las dos cosas o ninguna.
    // Así nunca se queda la semana a medias si algo falla.
    await this.dataSource.transaction(async (bd) => {
      await bd.delete(FranjaOcupada, { usuariaId });
      // Para el recordatorio de "¿Sigue igual tu horario?"
      await bd.update(Usuaria, usuariaId, { horarioRevisadoEn: new Date() });
      if (franjas.length > 0) {
        await bd.insert(
          FranjaOcupada,
          franjas.map((f) => ({ ...f, usuariaId })),
        );
      }
    });
    return this.leer(usuariaId);
  }

  // Busca una actividad solo entre las mías. Si es de otra persona,
  // responde "no encontrada": así no revelamos que existe.
  private async buscarMiActividad(usuariaId: string, id: string) {
    const actividad = await this.actividades.findOneBy({ id, usuariaId });
    if (!actividad) {
      throw new NotFoundException('Actividad no encontrada');
    }
    return actividad;
  }
}
