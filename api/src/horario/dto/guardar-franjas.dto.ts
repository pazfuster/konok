import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDivisibleBy,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

// Una media hora ocupada
export class FranjaDto {
  // De qué semana base: 0 = A ... 3 = D (si no se dice, la A)
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(3)
  base: number = 0;

  @IsInt({ message: 'El día debe ser un número entero' })
  @Min(1, { message: 'El día debe estar entre 1 (lunes) y 7 (domingo)' })
  @Max(7, { message: 'El día debe estar entre 1 (lunes) y 7 (domingo)' })
  diaSemana: number;

  @IsInt({ message: 'La hora debe ser un número entero de minutos' })
  @Min(480, { message: 'La primera franja es a las 8:00 (480)' })
  @Max(1410, { message: 'La última franja es a las 23:30 (1410)' })
  @IsDivisibleBy(30, { message: 'Las franjas empiezan en punto o y media' })
  minutoInicio: number;

  @IsUUID('4', { message: 'La actividad no es válida' })
  actividadId: string;
}

// La semana entera: sustituye a la que hubiera guardada
export class GuardarFranjasDto {
  @IsArray()
  // 4 bases x 7 días x 32 medias horas (de 8:00 a 24:00) = 896 como máximo
  @ArrayMaxSize(896, {
    message: 'Hay más franjas de las que caben en una semana',
  })
  @ValidateNested({ each: true }) // valida cada franja con FranjaDto
  @Type(() => FranjaDto) // convierte cada objeto recibido en un FranjaDto
  franjas: FranjaDto[];
}
