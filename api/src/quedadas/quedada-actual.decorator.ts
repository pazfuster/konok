import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { PeticionConQuedada } from './quedada.guard';

// @QuedadaActual() da al endpoint la quedada ya comprobada por QuedadaGuard
export const QuedadaActual = createParamDecorator(
  (_datos: unknown, contexto: ExecutionContext) =>
    contexto.switchToHttp().getRequest<PeticionConQuedada>().quedada,
);
