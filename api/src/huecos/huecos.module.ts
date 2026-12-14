import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GruposModule } from '../grupos/grupos.module';
import { Miembro } from '../grupos/miembro.entity';
import { FranjaOcupada } from '../horario/franja-ocupada.entity';
import { Respuesta } from '../quedadas/respuesta.entity';
import { HuecosController } from './huecos.controller';
import { HuecosService } from './huecos.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Miembro, FranjaOcupada, Respuesta]),
    GruposModule, // para usar MiembroGuard
  ],
  controllers: [HuecosController],
  providers: [HuecosService],
  exports: [HuecosService], // lo usa quedadas
})
export class HuecosModule {}
