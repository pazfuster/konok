import {
  IsBoolean,
  IsDivisibleBy,
  IsInt,
  IsOptional,
  Max,
  Min,
} from 'class-validator';

// "Disponible para quedar" y "Pausar disponibilidad". Se puede mandar solo una parte.
export class DisponibilidadDto {
  @IsOptional()
  @IsInt({ message: 'La hora debe ser un número entero de minutos' })
  @Min(480, { message: 'Como pronto, desde las 8:00' })
  @Max(1410, { message: 'Como tarde, desde las 23:30' })
  @IsDivisibleBy(30, { message: 'Las horas van en punto o y media' })
  desde?: number;

  @IsOptional()
  @IsInt({ message: 'La hora debe ser un número entero de minutos' })
  @Min(510, { message: 'Como pronto, hasta las 8:30' })
  @Max(1440, { message: 'Como tarde, hasta las 24:00' })
  @IsDivisibleBy(30, { message: 'Las horas van en punto o y media' })
  hasta?: number;

  @IsOptional()
  @IsBoolean({ message: 'La pausa es sí o no' })
  pausada?: boolean;
}
