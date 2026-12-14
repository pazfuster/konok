import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Actividad } from './actividad.entity';
import { FranjaOcupada } from './franja-ocupada.entity';
import { HorarioController } from './horario.controller';
import { HorarioService } from './horario.service';

@Module({
  imports: [TypeOrmModule.forFeature([Actividad, FranjaOcupada])],
  controllers: [HorarioController],
  providers: [HorarioService],
  exports: [HorarioService],
})
export class HorarioModule {}
