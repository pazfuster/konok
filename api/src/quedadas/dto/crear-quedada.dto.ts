import { Transform } from 'class-transformer';
import {
  IsDivisibleBy,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

export const quitarEspacios = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CrearQuedadaDto {
  // Una fecha real con la forma 'AAAA-MM-DD'
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'La fecha debe ser AAAA-MM-DD' })
  @IsISO8601({ strict: true }, { message: 'La fecha no existe' })
  fecha: string;

  @IsInt({ message: 'La hora debe ser un número entero de minutos' })
  @Min(480, { message: 'La primera franja es a las 8:00 (480)' })
  @Max(1410, { message: 'La última franja es a las 23:30 (1410)' })
  @IsDivisibleBy(30, { message: 'Las quedadas empiezan en punto o y media' })
  minutoInicio: number;

  @IsInt({ message: 'La duración debe ser un número entero de minutos' })
  @Min(30, { message: 'La duración mínima es de 30 minutos' })
  @Max(960, { message: 'La duración máxima es de 16 horas' })
  @IsDivisibleBy(30, { message: 'La duración va de media hora en media hora' })
  duracionMinutos: number;

  @IsOptional()
  @Transform(quitarEspacios)
  @IsString({ message: 'El lugar debe ser un texto' })
  @Length(1, 80, { message: 'El lugar debe tener entre 1 y 80 caracteres' })
  lugar?: string;
}
