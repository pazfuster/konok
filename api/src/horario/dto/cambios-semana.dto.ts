import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDivisibleBy,
  IsInt,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

// Una media hora de una fecha concreta que no es como en la semana tipo
export class CambioDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'La fecha debe ser AAAA-MM-DD' })
  fecha: string;

  @IsInt({ message: 'La hora debe ser un número entero de minutos' })
  @Min(480, { message: 'La primera franja es a las 8:00 (480)' })
  @Max(1410, { message: 'La última franja es a las 23:30 (1410)' })
  @IsDivisibleBy(30, { message: 'Las franjas empiezan en punto o y media' })
  minutoInicio: number;

  // null = libre esa media hora
  @ValidateIf((_, valor) => valor !== null)
  @IsUUID('4', { message: 'La actividad no es válida' })
  actividadId: string | null;
}

// Todos los cambios de una semana: sustituyen a los que hubiera
export class GuardarCambiosDto {
  @IsArray()
  @ArrayMaxSize(224, {
    message: 'Hay más cambios de los que caben en una semana',
  })
  @ValidateNested({ each: true })
  @Type(() => CambioDto)
  cambios: CambioDto[];
}
