import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Actividad } from './actividad.entity';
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
    private readonly dataSource: DataSource,
  ) {}

  // Mi horario completo: mis actividades y mis franjas ocupadas
  async leer(usuariaId: string) {
    const [actividades, franjas] = await Promise.all([
      this.actividades.find({
        select: { id: true, nombre: true, color: true },
        where: { usuariaId },
        order: { nombre: 'ASC' },
      }),
      this.franjas.find({
        select: { diaSemana: true, minutoInicio: true, actividadId: true },
        where: { usuariaId },
        order: { diaSemana: 'ASC', minutoInicio: 'ASC' },
      }),
    ]);
    return { actividades, franjas };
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

  // Sustituye toda la semana de una vez
  async guardarFranjas(usuariaId: string, franjas: FranjaDto[]) {
    // No puede haber dos actividades en la misma media hora
    const claves = new Set(
      franjas.map((f) => `${f.diaSemana}-${f.minutoInicio}`),
    );
    if (claves.size !== franjas.length) {
      throw new BadRequestException('Hay franjas repetidas');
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
