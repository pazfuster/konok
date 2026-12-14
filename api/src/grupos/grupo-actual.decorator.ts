import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { Grupo } from './grupo.entity';

// La petición, con el grupo que ha dejado en ella MiembroGuard
export type PeticionConGrupo = Request & { grupo?: Grupo };

// @GrupoActual() da al endpoint el grupo ya comprobado por MiembroGuard.
export const GrupoActual = createParamDecorator(
  (_datos: unknown, contexto: ExecutionContext) =>
    contexto.switchToHttp().getRequest<PeticionConGrupo>().grupo,
);
