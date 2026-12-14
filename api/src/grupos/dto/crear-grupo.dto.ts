import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

// Cuánto dura el vínculo del grupo
export enum DuracionVinculo {
  SEMANA = '1s',
  MES = '1m',
  TRES_MESES = '3m',
  SEIS_MESES = '6m',
  ANIO = '1a',
}

export const MIN_PERSONAS = 2;
export const MAX_PERSONAS = 30;

export class CrearGrupoDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'El nombre debe ser un texto' })
  @Length(1, 40, { message: 'El nombre debe tener entre 1 y 40 caracteres' })
  nombre: string;

  @IsEnum(DuracionVinculo, {
    message: 'La duración debe ser 1s, 1m, 3m, 6m o 1a',
  })
  duracion: DuracionVinculo;

  @IsInt({ message: 'El número de personas debe ser un número entero' })
  @Min(MIN_PERSONAS, { message: `Mínimo ${MIN_PERSONAS} personas` })
  @Max(MAX_PERSONAS, { message: `Máximo ${MAX_PERSONAS} personas` })
  maxPersonas: number;

  // Opcional: si no llega, se elige uno de la paleta pastel
  @IsOptional()
  @Matches(/^#[0-9a-fA-F]{6}$/, {
    message: 'El color debe ser un código como #DDF4EF',
  })
  color?: string;
}
