import { IsEnum, Matches } from 'class-validator';
import { DuracionVinculo } from './crear-grupo.dto';

// PUT /grupos/:id/mi-color
export class MiColorDto {
  @Matches(/^#[0-9a-fA-F]{6}$/, {
    message: 'El color debe ser un código como #DDF4EF',
  })
  color: string;
}

// POST /grupos/:id/renovar
export class RenovarGrupoDto {
  @IsEnum(DuracionVinculo, {
    message: 'La duración debe ser 1s, 1m, 3m, 6m o 1a',
  })
  duracion: DuracionVinculo;
}
