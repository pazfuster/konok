import { Transform } from 'class-transformer';
import { IsString, Length, Matches } from 'class-validator';

// Lo que manda quien entra sin cuenta desde un enlace de invitación
export class EntrarInvitadaDto {
  // El código del enlace: 43 caracteres de los que usa randomBytes en base64url
  @Matches(/^[A-Za-z0-9_-]{43}$/)
  codigo: string;

  // Solo su nombre (quita los espacios del principio y del final)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 40)
  nombre: string;
}
