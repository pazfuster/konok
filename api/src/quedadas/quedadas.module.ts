import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AvisosModule } from '../avisos/avisos.module';
import { GruposModule } from '../grupos/grupos.module';
import { HuecosModule } from '../huecos/huecos.module';
import { Quedada } from './quedada.entity';
import { QuedadaGuard } from './quedada.guard';
import {
  QuedadasController,
  QuedadasDelGrupoController,
} from './quedadas.controller';
import { QuedadasService } from './quedadas.service';
import { Respuesta } from './respuesta.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Quedada, Respuesta]),
    GruposModule, // MiembroGuard
    HuecosModule, // HuecosService
    AvisosModule, // AvisosService
  ],
  controllers: [QuedadasDelGrupoController, QuedadasController],
  providers: [QuedadasService, QuedadaGuard],
})
export class QuedadasModule {}
