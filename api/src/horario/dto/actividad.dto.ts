import { PartialType } from '@nestjs/mapped-types';
import { Transform } from 'class-transformer';
import { IsString, Length, Matches } from 'class-validator';

// DTO = "Data Transfer Object": la forma exacta que deben tener los datos
// que llegan a la API. Si no la cumplen, ValidationPipe responde error 400.

// Datos para crear una actividad
export class CrearActividadDto {
  // Quita los espacios del principio y del final antes de validar
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'El nombre debe ser un texto' })
  @Length(1, 30, { message: 'El nombre debe tener entre 1 y 30 caracteres' })
  nombre: string;

  @Matches(/^#[0-9a-fA-F]{6}$/, {
    message: 'El color debe ser un código como #DDF4EF',
  })
  color: string;
}

// Datos para cambiar una actividad: los mismos, pero todos opcionales
export class CambiarActividadDto extends PartialType(CrearActividadDto) {}
