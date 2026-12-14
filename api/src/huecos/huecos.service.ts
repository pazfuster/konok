import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Grupo } from '../grupos/grupo.entity';
import { Miembro } from '../grupos/miembro.entity';
import { FranjaOcupada } from '../horario/franja-ocupada.entity';
import { calcularHuecos } from './calcular-huecos';
import { ahoraEnMadrid } from './zona-horaria';

@Injectable()
export class HuecosService {
  constructor(
    @InjectRepository(Miembro) private readonly miembros: Repository<Miembro>,
    @InjectRepository(FranjaOcupada)
    private readonly franjas: Repository<FranjaOcupada>,
  ) {}

  async huecosDelGrupo(grupo: Grupo, duracionMinima: number) {
    const miembros = await this.miembros.find({
      select: { usuariaId: true },
      where: { grupoId: grupo.id },
    });
    const ids = miembros.map((m) => m.usuariaId);

    // Pedimos solo QUÉ franjas tiene ocupadas ALGUIEN del grupo.
    // DISTINCT junta las repetidas: ni siquiera el servidor sabe aquí
    // de quién es cada una. Las actividades no se leen nunca.
    const ocupadas = await this.franjas
      .createQueryBuilder('franja')
      .select([
        'franja.diaSemana AS "diaSemana"',
        'franja.minutoInicio AS "minutoInicio"',
      ])
      .distinct(true)
      .where({ usuariaId: In(ids) })
      .getRawMany<{ diaSemana: number; minutoInicio: number }>();

    const semanas = calcularHuecos({
      ahora: ahoraEnMadrid(),
      ocupadas: new Set(
        ocupadas.map((f) => `${f.diaSemana}-${f.minutoInicio}`),
      ),
      // Las quedadas a las que alguien va bloquearán franjas en la fase 6
      bloqueadas: new Set(),
      duracionMinima,
    });

    // La respuesta solo lleva los huecos comunes: nada de nadie en concreto
    return { duracionMinima, semanas };
  }
}
