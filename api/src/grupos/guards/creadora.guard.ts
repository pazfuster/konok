import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Usuaria } from '../../usuarias/usuaria.entity';
import { PeticionConGrupo } from '../grupo-actual.decorator';

// Va SIEMPRE después de MiembroGuard: deja pasar solo a la creadora.
// Aquí sí respondemos 403 ("prohibido"), porque ya es miembro
// y sabe que el grupo existe.
@Injectable()
export class CreadoraGuard implements CanActivate {
  canActivate(contexto: ExecutionContext) {
    const req = contexto.switchToHttp().getRequest<PeticionConGrupo>();
    const yo = req.user as Usuaria;
    if (!req.grupo || req.grupo.creadoraId !== yo.id) {
      throw new ForbiddenException(
        'Solo la creadora del grupo puede hacer esto',
      );
    }
    return true;
  }
}
