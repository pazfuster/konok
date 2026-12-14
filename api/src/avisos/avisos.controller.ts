import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { UsuariaActual } from '../auth/usuaria-actual.decorator';
import { Usuaria } from '../usuarias/usuaria.entity';
import { AvisosService } from './avisos.service';
import { PreferenciasDto } from './dto/preferencias.dto';

// Los avisos de la usuaria que ha iniciado sesión. Cada una solo ve
// y toca los suyos: todas las consultas filtran por su id.
@Controller('avisos')
export class AvisosController {
  constructor(private readonly avisosService: AvisosService) {}

  // GET /avisos -> los últimos 50, el más nuevo primero
  @Get()
  listar(@UsuariaActual() yo: Usuaria) {
    return this.avisosService.listar(yo.id);
  }

  // GET /avisos/no-leidos -> { total } para el número de la campana
  @Get('no-leidos')
  noLeidos(@UsuariaActual() yo: Usuaria) {
    return this.avisosService.noLeidos(yo.id);
  }

  // POST /avisos/leidos -> marca todos como leídos
  @HttpCode(204)
  @Post('leidos')
  marcarTodos(@UsuariaActual() yo: Usuaria) {
    return this.avisosService.marcarTodos(yo.id);
  }

  // PUT /avisos/:id/leido -> marca uno como leído
  @HttpCode(204)
  @Put(':id/leido')
  marcarLeido(
    @UsuariaActual() yo: Usuaria,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.avisosService.marcarLeido(yo.id, id);
  }

  // GET /avisos/preferencias -> qué avisos quiero recibir
  @Get('preferencias')
  preferencias(@UsuariaActual() yo: Usuaria) {
    return this.avisosService.preferencias(yo.id);
  }

  // PATCH /avisos/preferencias -> cambia uno o varios
  @Patch('preferencias')
  cambiarPreferencias(
    @UsuariaActual() yo: Usuaria,
    @Body() datos: PreferenciasDto,
  ) {
    return this.avisosService.cambiarPreferencias(yo.id, datos);
  }
}
