import { Type } from 'class-transformer';
import { IsIn, IsOptional } from 'class-validator';

export const DURACIONES_MINIMAS = [30, 60, 120, 180];

// Lo que llega en la URL: /grupos/:id/huecos?duracionMinima=60
export class ConsultarHuecosDto {
  @IsOptional()
  @Type(() => Number) // en la URL todo es texto: '60' -> 60
  @IsIn(DURACIONES_MINIMAS, {
    message: 'La duración mínima debe ser 30, 60, 120 o 180 minutos',
  })
  duracionMinima: number = 30;
}
