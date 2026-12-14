import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GruposModule } from '../grupos/grupos.module';
import { Miembro } from '../grupos/miembro.entity';
import { FranjaOcupada } from '../horario/franja-ocupada.entity';
import { HuecosController } from './huecos.controller';
import { HuecosService } from './huecos.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Miembro, FranjaOcupada]),
    GruposModule, // para usar MiembroGuard
  ],
  controllers: [HuecosController],
  providers: [HuecosService],
})
export class HuecosModule {}
