import { Transform } from 'class-transformer';
import { IsString, MaxLength } from 'class-validator';
import { quitarEspacios } from './crear-quedada.dto';

// Cambiar el lugar de una quedada. Un texto vacío quita el lugar.
export class CambiarLugarDto {
  @Transform(quitarEspacios)
  @IsString({ message: 'El lugar debe ser un texto' })
  @MaxLength(80, { message: 'El lugar puede tener 80 caracteres como máximo' })
  lugar: string;
}
