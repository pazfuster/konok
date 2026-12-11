import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Grupo } from './grupos/grupo.entity';
import { Invitacion } from './grupos/invitacion.entity';
import { Miembro } from './grupos/miembro.entity';
import { Actividad } from './horario/actividad.entity';
import { FranjaOcupada } from './horario/franja-ocupada.entity';
import { Quedada } from './quedadas/quedada.entity';
import { Respuesta } from './quedadas/respuesta.entity';
import { SaludController } from './salud/salud.controller';
import { Usuaria } from './usuarias/usuaria.entity';

// Módulo principal: reúne todas las piezas de la API.
@Module({
  imports: [
    // Lee el archivo .env y lo pone a disposición de toda la aplicación
    ConfigModule.forRoot({ isGlobal: true }),

    // Conecta TypeORM con PostgreSQL.
    // Es "Async" porque necesita que antes se haya leído el .env.
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        // getOrThrow: si falta la variable, la API no arranca y avisa
        url: config.getOrThrow<string>('DATABASE_URL'),
        entities: [
          Usuaria,
          Actividad,
          FranjaOcupada,
          Grupo,
          Miembro,
          Invitacion,
          Quedada,
          Respuesta,
        ],
        // Crea y actualiza las tablas a partir de las entidades.
        // En producción se desactiva: un cambio podría borrar datos reales.
        synchronize: config.get<string>('NODE_ENV') !== 'production',
      }),
    }),
  ],
  controllers: [SaludController],
})
export class AppModule {}
