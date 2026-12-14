import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Usuaria } from '../usuarias/usuaria.entity';
import { Actividad } from './actividad.entity';
import { CambioSemana } from './cambio-semana.entity';
import { FranjaOcupada } from './franja-ocupada.entity';
import { HorarioController } from './horario.controller';
import { HorarioService } from './horario.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Actividad, FranjaOcupada, CambioSemana, Usuaria]),
  ],
  controllers: [HorarioController],
  providers: [HorarioService],
  exports: [HorarioService],
})
export class HorarioModule {}
