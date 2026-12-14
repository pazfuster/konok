import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { UsuariaActual } from '../auth/usuaria-actual.decorator';
import { GrupoActual } from '../grupos/grupo-actual.decorator';
import { Grupo } from '../grupos/grupo.entity';
import { MiembroGuard } from '../grupos/guards/miembro.guard';
import { Usuaria } from '../usuarias/usuaria.entity';
import { ConsultarHuecosDto } from './dto/consultar-huecos.dto';
import { HuecosService } from './huecos.service';

@Controller('grupos/:id/huecos')
@UseGuards(MiembroGuard) // solo los miembros del grupo
export class HuecosController {
  constructor(private readonly huecosService: HuecosService) {}

  // GET /grupos/:id/huecos?duracionMinima=60
  @Get()
  huecos(
    @UsuariaActual() yo: Usuaria,
    @GrupoActual() grupo: Grupo,
    @Query() consulta: ConsultarHuecosDto,
  ) {
    return this.huecosService.huecosDelGrupo(
      grupo,
      consulta.duracionMinima,
      yo.id,
    );
  }
}
