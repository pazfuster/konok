import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { UsuariaActual } from '../auth/usuaria-actual.decorator';
import { Usuaria } from '../usuarias/usuaria.entity';
import { CrearGrupoDto } from './dto/crear-grupo.dto';
import { MiColorDto, RenovarGrupoDto } from './dto/grupo-extra.dto';
import { GrupoActual } from './grupo-actual.decorator';
import { Grupo } from './grupo.entity';
import { GruposService } from './grupos.service';
import { CreadoraGuard } from './guards/creadora.guard';
import { MiembroGuard } from './guards/miembro.guard';

@Controller('grupos')
export class GruposController {
  constructor(private readonly gruposService: GruposService) {}

  // GET /grupos -> mis grupos activos
  @Get()
  listar(@UsuariaActual() yo: Usuaria) {
    return this.gruposService.listarMios(yo.id);
  }

  // POST /grupos -> crea un grupo (y me hace miembro)
  @Post()
  crear(@UsuariaActual() yo: Usuaria, @Body() datos: CrearGrupoDto) {
    // Las invitadas sin cuenta solo pueden estar en los grupos a los que las
    // invitan: si perdieran la sesión, nadie podría gestionar su grupo
    if (yo.email === null) {
      throw new ForbiddenException('Para crear grupos, entra con Google');
    }
    return this.gruposService.crear(yo.id, datos);
  }

  // GET /grupos/:id -> detalle (solo miembros)
  @Get(':id')
  @UseGuards(MiembroGuard)
  detalle(@UsuariaActual() yo: Usuaria, @GrupoActual() grupo: Grupo) {
    return this.gruposService.detalle(grupo, yo.id);
  }

  // PUT /grupos/:id/mi-color -> el color con el que yo veo el grupo
  @Put(':id/mi-color')
  @UseGuards(MiembroGuard)
  cambiarMiColor(
    @UsuariaActual() yo: Usuaria,
    @GrupoActual() grupo: Grupo,
    @Body() datos: MiColorDto,
  ) {
    return this.gruposService.cambiarMiColor(grupo, yo.id, datos.color);
  }

  // POST /grupos/:id/renovar -> alarga el grupo desde hoy (solo la creadora)
  @Post(':id/renovar')
  @HttpCode(200)
  @UseGuards(MiembroGuard, CreadoraGuard)
  renovar(
    @UsuariaActual() yo: Usuaria,
    @GrupoActual() grupo: Grupo,
    @Body() datos: RenovarGrupoDto,
  ) {
    return this.gruposService.renovar(grupo, yo.id, datos.duracion);
  }

  // DELETE /grupos/:id -> borra el grupo (solo la creadora)
  @Delete(':id')
  @HttpCode(204)
  @UseGuards(MiembroGuard, CreadoraGuard) // primero uno y después el otro
  borrar(@GrupoActual() grupo: Grupo) {
    return this.gruposService.borrar(grupo);
  }

  // DELETE /grupos/:id/miembros/yo -> salgo del grupo
  @Delete(':id/miembros/yo')
  @HttpCode(204)
  @UseGuards(MiembroGuard)
  salir(@UsuariaActual() yo: Usuaria, @GrupoActual() grupo: Grupo) {
    return this.gruposService.salir(grupo, yo.id);
  }

  // POST /grupos/:id/invitaciones -> crea un enlace (solo la creadora)
  @Post(':id/invitaciones')
  @UseGuards(MiembroGuard, CreadoraGuard)
  crearInvitacion(@GrupoActual() grupo: Grupo) {
    return this.gruposService.crearInvitacion(grupo);
  }

  // GET /grupos/:id/invitaciones -> enlaces activos (solo la creadora)
  @Get(':id/invitaciones')
  @UseGuards(MiembroGuard, CreadoraGuard)
  listarInvitaciones(@GrupoActual() grupo: Grupo) {
    return this.gruposService.listarInvitaciones(grupo);
  }

  // DELETE /grupos/:id/invitaciones/:invitacionId -> anula un enlace
  @Delete(':id/invitaciones/:invitacionId')
  @HttpCode(204)
  @UseGuards(MiembroGuard, CreadoraGuard)
  anularInvitacion(
    @GrupoActual() grupo: Grupo,
    @Param('invitacionId', ParseUUIDPipe) invitacionId: string,
  ) {
    return this.gruposService.anularInvitacion(grupo, invitacionId);
  }
}
