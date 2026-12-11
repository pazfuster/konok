import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

// @UsuariaActual() da al endpoint la usuaria que ha iniciado sesión.
// Sale del JWT, así que nadie puede hacerse pasar por otra persona.
export const UsuariaActual = createParamDecorator(
  (_datos: unknown, contexto: ExecutionContext) =>
    contexto.switchToHttp().getRequest<Request>().user,
);
