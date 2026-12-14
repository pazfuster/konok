import { IsBoolean, IsOptional } from 'class-validator';

// Qué avisos quiere recibir cada usuaria. Se puede mandar solo uno.
export class PreferenciasDto {
  @IsOptional()
  @IsBoolean()
  propuestas?: boolean;

  @IsOptional()
  @IsBoolean()
  noPuede?: boolean;

  @IsOptional()
  @IsBoolean()
  nuevaMiembro?: boolean;

  @IsOptional()
  @IsBoolean()
  caducidad?: boolean;

  @IsOptional()
  @IsBoolean()
  revisar?: boolean;
}
