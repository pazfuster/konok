import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AvisosModule } from '../avisos/avisos.module';
import { Grupo } from './grupo.entity';
import { GruposController } from './grupos.controller';
import { GruposService } from './grupos.service';
import { CreadoraGuard } from './guards/creadora.guard';
import { MiembroGuard } from './guards/miembro.guard';
import { Invitacion } from './invitacion.entity';
import { InvitacionesController } from './invitaciones.controller';
import { Miembro } from './miembro.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Grupo, Miembro, Invitacion]),
    AvisosModule, // avisar a la creadora cuando alguien entra
  ],
  controllers: [GruposController, InvitacionesController],
  providers: [GruposService, MiembroGuard, CreadoraGuard],
  // Las fases de huecos y quedadas también usarán los guards
  exports: [GruposService, MiembroGuard, CreadoraGuard],
})
export class GruposModule {}
