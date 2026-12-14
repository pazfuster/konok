import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { UsuariaActual } from '../auth/usuaria-actual.decorator';
import { GrupoActual } from '../grupos/grupo-actual.decorator';
import { Grupo } from '../grupos/grupo.entity';
import { MiembroGuard } from '../grupos/guards/miembro.guard';
import { Usuaria } from '../usuarias/usuaria.entity';
import { CambiarLugarDto } from './dto/cambiar-lugar.dto';
import { CrearQuedadaDto } from './dto/crear-quedada.dto';
import { ResponderDto } from './dto/responder.dto';
import { QuedadaActual } from './quedada-actual.decorator';
import { Quedada } from './quedada.entity';
import { QuedadaGuard } from './quedada.guard';
import { QuedadasService } from './quedadas.service';

// Quedadas dentro de un grupo: /grupos/:id/quedadas
@Controller('grupos/:id/quedadas')
@UseGuards(MiembroGuard)
export class QuedadasDelGrupoController {
  constructor(private readonly quedadasService: QuedadasService) {}

  // GET /grupos/:id/quedadas -> las que aún no han terminado
  @Get()
  listar(@UsuariaActual() yo: Usuaria, @GrupoActual() grupo: Grupo) {
    return this.quedadasService.delGrupo(grupo, yo.id);
  }

  // POST /grupos/:id/quedadas -> propone una quedada en un hueco
  @Post()
  proponer(
    @UsuariaActual() yo: Usuaria,
    @GrupoActual() grupo: Grupo,
    @Body() datos: CrearQuedadaDto,
  ) {
    return this.quedadasService.proponer(grupo, yo.id, datos);
  }
}

// La pestaña Quedadas y las acciones sobre una quedada: /quedadas
@Controller('quedadas')
export class QuedadasController {
  constructor(private readonly quedadasService: QuedadasService) {}

  // GET /quedadas -> pendientes, próximas y pasadas
  @Get()
  mias(@UsuariaActual() yo: Usuaria) {
    return this.quedadasService.misQuedadas(yo.id);
  }

  // GET /quedadas/:id -> el detalle de una quedada
  @Get(':id')
  @UseGuards(QuedadaGuard)
  detalle(@UsuariaActual() yo: Usuaria, @QuedadaActual() quedada: Quedada) {
    return this.quedadasService.detalle(quedada, yo.id);
  }

  // PATCH /quedadas/:id -> cambia el lugar (solo quien la propuso)
  @Patch(':id')
  @UseGuards(QuedadaGuard)
  cambiarLugar(
    @UsuariaActual() yo: Usuaria,
    @QuedadaActual() quedada: Quedada,
    @Body() datos: CambiarLugarDto,
  ) {
    return this.quedadasService.cambiarLugar(quedada, yo.id, datos.lugar);
  }

  // PUT /quedadas/:id/respuesta -> "Voy" o "No puedo"
  @Put(':id/respuesta')
  @UseGuards(QuedadaGuard)
  responder(
    @UsuariaActual() yo: Usuaria,
    @QuedadaActual() quedada: Quedada,
    @Body() datos: ResponderDto,
  ) {
    return this.quedadasService.responder(quedada, yo.id, datos.valor);
  }

  // DELETE /quedadas/:id -> la cancela quien la propuso
  @Delete(':id')
  @HttpCode(204)
  @UseGuards(QuedadaGuard)
  cancelar(@UsuariaActual() yo: Usuaria, @QuedadaActual() quedada: Quedada) {
    return this.quedadasService.cancelar(quedada, yo.id);
  }
}
