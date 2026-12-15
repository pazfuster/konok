import { IsInt, Max, Min } from 'class-validator';

// Horario rotativo: cuántas semanas base se turnan y cuál toca esta semana
export class RotacionDto {
  @IsInt()
  @Min(1)
  @Max(4)
  numBases: number; // 1 = no rota, 2 = A/B, 3 = A/B/C, 4 = A/B/C/D

  @IsInt()
  @Min(0)
  @Max(3)
  baseEstaSemana: number; // 0 = A, 1 = B...
}
