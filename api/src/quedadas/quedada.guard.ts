import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import type { Request } from 'express';
import { MoreThan, Repository } from 'typeorm';
import { Usuaria } from '../usuarias/usuaria.entity';
import { Quedada } from './quedada.entity';

export type PeticionConQuedada = Request & { quedada?: Quedada };

// Deja pasar solo si la quedada :id es de un grupo activo
// del que la usuaria es miembro. Si no, 404.
@Injectable()
export class QuedadaGuard implements CanActivate {
  constructor(
    @InjectRepository(Quedada) private readonly quedadas: Repository<Quedada>,
  ) {}

  async canActivate(contexto: ExecutionContext) {
    const req = contexto.switchToHttp().getRequest<PeticionConQuedada>();
    const id = req.params.id;
    const yo = req.user as Usuaria;

    const quedada =
      typeof id === 'string' && isUUID(id)
        ? await this.quedadas.findOne({
            where: {
              id,
              grupo: {
                caducaEn: MoreThan(new Date()),
                miembros: { usuariaId: yo.id },
              },
            },
          })
        : null;

    if (!quedada) {
      throw new NotFoundException('Quedada no encontrada');
    }
    req.quedada = quedada;
    return true;
  }
}
