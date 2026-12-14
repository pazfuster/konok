import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { Usuaria } from '../../usuarias/usuaria.entity';
import { PeticionConGrupo } from '../grupo-actual.decorator';
import { GruposService } from '../grupos.service';

// Deja pasar solo si la usuaria es miembro del grupo :id y el grupo
// no ha caducado. Se usa en TODAS las rutas /grupos/:id/...
@Injectable()
export class MiembroGuard implements CanActivate {
  constructor(private readonly gruposService: GruposService) {}

  async canActivate(contexto: ExecutionContext) {
    const req = contexto.switchToHttp().getRequest<PeticionConGrupo>();
    const grupoId = req.params.id;
    const yo = req.user as Usuaria;

    const grupo =
      typeof grupoId === 'string' && isUUID(grupoId)
        ? await this.gruposService.buscarComoMiembro(grupoId, yo.id)
        : null;

    // Si no es miembro, "no encontrado": no revelamos que el grupo existe
    if (!grupo) {
      throw new NotFoundException('Grupo no encontrado');
    }
    req.grupo = grupo; // para que el endpoint no lo tenga que buscar otra vez
    return true;
  }
}
