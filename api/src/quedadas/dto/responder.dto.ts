import { IsEnum } from 'class-validator';
import { ValorRespuesta } from '../respuesta.entity';

export class ResponderDto {
  @IsEnum(ValorRespuesta, { message: 'La respuesta debe ser voy o no_puedo' })
  valor: ValorRespuesta;
}
