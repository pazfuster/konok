import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Grupo } from '../grupos/grupo.entity';
import { Miembro } from '../grupos/miembro.entity';
import { Usuaria } from '../usuarias/usuaria.entity';
import { Aviso } from './aviso.entity';
import { AvisosController } from './avisos.controller';
import { AvisosService } from './avisos.service';

@Module({
  imports: [TypeOrmModule.forFeature([Aviso, Usuaria, Grupo, Miembro])],
  controllers: [AvisosController],
  providers: [AvisosService],
  exports: [AvisosService], // grupos y quedadas crean avisos
})
export class AvisosModule {}
