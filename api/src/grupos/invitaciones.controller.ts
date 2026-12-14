import {
  Controller,
  Get,
  NotFoundException,
  Param,
  PipeTransform,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { UsuariaActual } from '../auth/usuaria-actual.decorator';
import { Usuaria } from '../usuarias/usuaria.entity';
import { GruposService } from './grupos.service';

// Comprueba que el código tiene la forma de los nuestros (43 caracteres)
// antes de buscarlo en la base de datos.
class CodigoPipe implements PipeTransform<string, string> {
  transform(codigo: string) {
    if (!/^[A-Za-z0-9_-]{43}$/.test(codigo)) {
      throw new NotFoundException('La invitación no es válida o ha caducado');
    }
    return codigo;
  }
}

// Lo que hace quien abre un enlace de invitación (tiene que haber entrado).
// Límite más estricto: 10 intentos por minuto, para no probar códigos.
@Throttle({ default: { limit: 10, ttl: 60_000 } })
@Controller('invitaciones')
export class InvitacionesController {
  constructor(private readonly gruposService: GruposService) {}

  // GET /invitaciones/:codigo -> a qué grupo invita
  @Get(':codigo')
  ver(
    @UsuariaActual() yo: Usuaria,
    @Param('codigo', CodigoPipe) codigo: string,
  ) {
    return this.gruposService.verGrupoDeInvitacion(codigo, yo.id);
  }

  // POST /invitaciones/:codigo/unirse -> me uno al grupo
  @Post(':codigo/unirse')
  unirse(
    @UsuariaActual() yo: Usuaria,
    @Param('codigo', CodigoPipe) codigo: string,
  ) {
    return this.gruposService.unirse(codigo, yo.id);
  }
}
