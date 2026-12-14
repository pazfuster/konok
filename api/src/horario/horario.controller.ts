import {
  Body,
  Controller,
  Delete,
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
import { CambiarActividadDto, CrearActividadDto } from './dto/actividad.dto';
import { GuardarFranjasDto } from './dto/guardar-franjas.dto';
import { HorarioService } from './horario.service';

// Endpoints de "Mi horario". Ninguno recibe el id de una usuaria:
// siempre se usa la que ha iniciado sesión, así que es imposible
// pedir el horario de otra persona.
@Controller('horario')
export class HorarioController {
  constructor(private readonly horarioService: HorarioService) {}

  // GET /horario -> mi semana tipo
  @Get()
  leer(@UsuariaActual() yo: Usuaria) {
    return this.horarioService.leer(yo.id);
  }

  // PUT /horario/franjas -> guarda mi semana tipo entera
  @Put('franjas')
  guardarFranjas(
    @UsuariaActual() yo: Usuaria,
    @Body() datos: GuardarFranjasDto,
  ) {
    return this.horarioService.guardarFranjas(yo.id, datos.franjas);
  }

  // POST /horario/actividades -> crea una actividad
  @Post('actividades')
  crearActividad(
    @UsuariaActual() yo: Usuaria,
    @Body() datos: CrearActividadDto,
  ) {
    return this.horarioService.crearActividad(yo.id, datos);
  }

  // PATCH /horario/actividades/:id -> cambia el nombre o el color
  @Patch('actividades/:id')
  cambiarActividad(
    @UsuariaActual() yo: Usuaria,
    @Param('id', ParseUUIDPipe) id: string, // si no es un uuid, error 400
    @Body() datos: CambiarActividadDto,
  ) {
    return this.horarioService.cambiarActividad(yo.id, id, datos);
  }

  // DELETE /horario/actividades/:id -> borra la actividad y sus franjas
  @Delete('actividades/:id')
  @HttpCode(204)
  borrarActividad(
    @UsuariaActual() yo: Usuaria,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.horarioService.borrarActividad(yo.id, id);
  }
}
