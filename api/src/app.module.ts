import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { Aviso } from './avisos/aviso.entity';
import { AvisosModule } from './avisos/avisos.module';
import { JwtGuard } from './auth/jwt.guard';
import { comprobarEntorno } from './config/comprobar-entorno';
import { Grupo } from './grupos/grupo.entity';
import { GruposModule } from './grupos/grupos.module';
import { Invitacion } from './grupos/invitacion.entity';
import { Miembro } from './grupos/miembro.entity';
import { Actividad } from './horario/actividad.entity';
import { CambioSemana } from './horario/cambio-semana.entity';
import { FranjaOcupada } from './horario/franja-ocupada.entity';
import { HorarioModule } from './horario/horario.module';
import { HuecosModule } from './huecos/huecos.module';
import { Quedada } from './quedadas/quedada.entity';
import { LimpiezaModule } from './limpieza/limpieza.module';
import { QuedadasModule } from './quedadas/quedadas.module';
import { Respuesta } from './quedadas/respuesta.entity';
import { SaludController } from './salud/salud.controller';
import { Usuaria } from './usuarias/usuaria.entity';
import { UsuariasModule } from './usuarias/usuarias.module';

// Módulo principal: reúne todas las piezas de la API.
@Module({
  imports: [
    // Lee el archivo .env y lo pone a disposición de toda la aplicación
    ConfigModule.forRoot({ isGlobal: true, validate: comprobarEntorno }),

    // Máximo 100 peticiones por minuto desde la misma dirección IP
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),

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
          Aviso,
          CambioSemana,
        ],
        // Crea y actualiza las tablas a partir de las entidades.
        // En producción se desactiva: un cambio podría borrar datos reales.
        synchronize: config.get<string>('NODE_ENV') !== 'production',
      }),
    }),

    UsuariasModule,
    AuthModule,
    HorarioModule,
    GruposModule,
    HuecosModule,
    QuedadasModule,
    AvisosModule,
    LimpiezaModule,
  ],
  controllers: [SaludController],
  // Guards globales: se aplican a todos los endpoints, en este orden
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtGuard },
  ],
})
export class AppModule {}
