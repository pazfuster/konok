import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GruposModule } from '../grupos/grupos.module';
import { Miembro } from '../grupos/miembro.entity';
import { CambioSemana } from '../horario/cambio-semana.entity';
import { FranjaOcupada } from '../horario/franja-ocupada.entity';
import { Usuaria } from '../usuarias/usuaria.entity';
import { Respuesta } from '../quedadas/respuesta.entity';
import { HuecosController } from './huecos.controller';
import { HuecosService } from './huecos.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Miembro,
      FranjaOcupada,
      Respuesta,
      CambioSemana,
      Usuaria,
    ]),
    GruposModule, // para usar MiembroGuard
  ],
  controllers: [HuecosController],
  providers: [HuecosService],
  exports: [HuecosService], // lo usa quedadas
})
export class HuecosModule {}
