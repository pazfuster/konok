import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { DataSource, LessThan, LessThanOrEqual } from 'typeorm';
import { Grupo } from '../grupos/grupo.entity';
import { Invitacion } from '../grupos/invitacion.entity';
import { ahoraEnMadrid, ZONA_HORARIA } from '../huecos/zona-horaria';
import { Quedada } from '../quedadas/quedada.entity';
import { restarMeses } from './restar-meses';

// Meses que se guardan las quedadas pasadas
export const MESES_QUEDADAS_PASADAS = 3;

// Borra sola los datos que ya no hacen falta (guardar lo mínimo).
@Injectable()
export class LimpiezaService implements OnApplicationBootstrap {
  private readonly logger = new Logger(LimpiezaService.name);

  constructor(private readonly datos: DataSource) {}

  // Todos los días a las 4:00 de la mañana (hora de Madrid)
  @Cron('0 4 * * *', { timeZone: ZONA_HORARIA })
  async limpiarCadaDia() {
    await this.limpiarSinFallar();
  }

  // También al arrancar: en Render el servidor gratuito se duerme
  // y podría no estar despierto a las 4:00.
  onApplicationBootstrap() {
    if (process.env.NODE_ENV !== 'test') {
      void this.limpiarSinFallar(); // sin esperar: no retrasa el arranque
    }
  }

  // Si algo falla se apunta en el registro, pero la API sigue funcionando
  private async limpiarSinFallar() {
    try {
      const borrado = await this.limpiar();
      this.logger.log(`Limpieza hecha: ${JSON.stringify(borrado)}`);
    } catch (error) {
      this.logger.error('La limpieza ha fallado', error);
    }
  }

  async limpiar() {
    const ahora = new Date();
    const limite = restarMeses(ahoraEnMadrid().fecha, MESES_QUEDADAS_PASADAS);

    // 1. Grupos caducados. Por CASCADE se borra todo lo de dentro:
    //    miembros, invitaciones, quedadas y respuestas.
    const grupos = await this.datos
      .getRepository(Grupo)
      .delete({ caducaEn: LessThanOrEqual(ahora) });

    // 2. Quedadas de hace más de 3 meses (y sus respuestas)
    const quedadas = await this.datos
      .getRepository(Quedada)
      .delete({ fecha: LessThan(limite) });

    // 3. Invitaciones que ya no sirven: caducadas o anuladas
    const invitaciones = this.datos.getRepository(Invitacion);
    const caducadas = await invitaciones.delete({
      caducaEn: LessThanOrEqual(ahora),
    });
    const anuladas = await invitaciones.delete({ anulada: true });

    return {
      grupos: grupos.affected ?? 0,
      quedadas: quedadas.affected ?? 0,
      invitaciones: (caducadas.affected ?? 0) + (anuladas.affected ?? 0),
    };
  }
}
