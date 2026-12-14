import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { DataSource, LessThan, LessThanOrEqual } from 'typeorm';
import { Aviso } from '../avisos/aviso.entity';
import { Grupo } from '../grupos/grupo.entity';
import { CambioSemana } from '../horario/cambio-semana.entity';
import { lunesDeLaSemana } from '../huecos/calcular-huecos';
import { Invitacion } from '../grupos/invitacion.entity';
import { ahoraEnMadrid, ZONA_HORARIA } from '../huecos/zona-horaria';
import { Quedada } from '../quedadas/quedada.entity';
import { restarMeses } from './restar-meses';

// Meses que se guardan las quedadas pasadas
export const MESES_QUEDADAS_PASADAS = 3;
// Días que se guardan los avisos
export const DIAS_AVISOS = 60;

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

    // 4. Avisos de hace más de 60 días
    const avisos = await this.datos.getRepository(Aviso).delete({
      creadoEn: LessThan(
        new Date(ahora.getTime() - DIAS_AVISOS * 24 * 3600 * 1000),
      ),
    });

    // 5. Cambios "solo esta semana" de semanas que ya han pasado
    const cambios = await this.datos.getRepository(CambioSemana).delete({
      fecha: LessThan(lunesDeLaSemana(ahoraEnMadrid().fecha)),
    });

    // 6. Invitadas sin cuenta que ya no están en ningún grupo (salieron o
    //    el grupo caducó). Sin grupo no pueden hacer nada con KONOK.
    // (con PostgreSQL, un DELETE devuelve [filas, cuántas se han borrado])
    const [, invitadas] = await this.datos.query<[unknown[], number]>(
      `DELETE FROM usuarias u
        WHERE u.email IS NULL
          AND NOT EXISTS (SELECT 1 FROM miembros m WHERE m."usuariaId" = u.id)`,
    );

    return {
      cambios: cambios.affected ?? 0,
      avisos: avisos.affected ?? 0,
      grupos: grupos.affected ?? 0,
      quedadas: quedadas.affected ?? 0,
      invitaciones: (caducadas.affected ?? 0) + (anuladas.affected ?? 0),
      invitadas,
    };
  }
}
