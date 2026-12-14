import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Grupo } from '../grupos/grupo.entity';
import { Miembro } from '../grupos/miembro.entity';
import { FranjaOcupada } from '../horario/franja-ocupada.entity';
import { Respuesta, ValorRespuesta } from '../quedadas/respuesta.entity';
import {
  calcularHuecos,
  clavesDeFranjas,
  lunesDeLaSemana,
  Persona,
  SEMANAS,
  sumarDias,
} from './calcular-huecos';
import { ahoraEnMadrid } from './zona-horaria';

@Injectable()
export class HuecosService {
  constructor(
    @InjectRepository(Miembro) private readonly miembros: Repository<Miembro>,
    @InjectRepository(FranjaOcupada)
    private readonly franjas: Repository<FranjaOcupada>,
    @InjectRepository(Respuesta)
    private readonly respuestas: Repository<Respuesta>,
  ) {}

  async huecosDelGrupo(grupo: Grupo, duracionMinima: number) {
    const ahora = ahoraEnMadrid();
    const lunes = lunesDeLaSemana(ahora.fecha);
    const ids = await this.idsDeMiembros(grupo);

    const [ocupadas, bloqueadas] = await Promise.all([
      this.franjasOcupadas(ids),
      this.franjasBloqueadas(ids, lunes, sumarDias(lunes, SEMANAS * 7 - 1)),
    ]);

    // Las franjas de cada persona, solo para contar quién está libre.
    // Las personas no llevan nombre: son anónimas dentro del cálculo.
    const personas: Persona[] = ids.map((id) => ({
      ocupadas: ocupadas.get(id) ?? new Set(),
      bloqueadas: bloqueadas.get(id) ?? new Set(),
    }));

    const semanas = calcularHuecos({ ahora, personas, duracionMinima });
    // La respuesta solo lleva los huecos: nada de nadie en concreto
    return { duracionMinima, semanas };
  }

  // Los huecos de un día concreto (lo usa quedadas para comprobar una propuesta)
  async huecosDelDia(grupo: Grupo, fecha: string) {
    const { semanas } = await this.huecosDelGrupo(grupo, 30);
    const dia = semanas.flatMap((s) => s.dias).find((d) => d.fecha === fecha);
    return dia?.huecos ?? []; // fuera de las 4 semanas no hay huecos
  }

  private async idsDeMiembros(grupo: Grupo) {
    const miembros = await this.miembros.find({
      select: { usuariaId: true },
      where: { grupoId: grupo.id },
    });
    return miembros.map((m) => m.usuariaId);
  }

  // Franjas de la semana tipo ocupadas, agrupadas por persona.
  // Las actividades (qué hace cada una) no se leen nunca.
  private async franjasOcupadas(ids: string[]) {
    const filas = await this.franjas.find({
      select: { usuariaId: true, diaSemana: true, minutoInicio: true },
      where: { usuariaId: In(ids) },
    });
    const porPersona = new Map<string, Set<string>>();
    for (const f of filas) {
      agregar(porPersona, f.usuariaId, [`${f.diaSemana}-${f.minutoInicio}`]);
    }
    return porPersona;
  }

  // Franjas de fechas concretas en las que cada persona del grupo ha dicho
  // "Voy" a una quedada de CUALQUIERA de sus grupos activos.
  private async franjasBloqueadas(ids: string[], desde: string, hasta: string) {
    const filas = await this.respuestas
      .createQueryBuilder('respuesta')
      .innerJoin('respuesta.quedada', 'quedada')
      .innerJoin('quedada.grupo', 'grupo')
      .select([
        // to_char: la fecha como texto 'AAAA-MM-DD'
        `to_char(quedada.fecha, 'YYYY-MM-DD') AS fecha`,
        'quedada.minutoInicio AS "minutoInicio"',
        'quedada.duracionMinutos AS "duracionMinutos"',
        'respuesta.usuariaId AS "usuariaId"',
      ])
      .where('respuesta.valor = :voy', { voy: ValorRespuesta.VOY })
      .andWhere('respuesta.usuariaId IN (:...ids)', { ids })
      .andWhere('grupo.caducaEn > now()')
      .andWhere('quedada.fecha BETWEEN :desde AND :hasta', { desde, hasta })
      .getRawMany<{
        fecha: string;
        minutoInicio: number;
        duracionMinutos: number;
        usuariaId: string;
      }>();

    const porPersona = new Map<string, Set<string>>();
    for (const q of filas) {
      agregar(
        porPersona,
        q.usuariaId,
        clavesDeFranjas(q.fecha, q.minutoInicio, q.duracionMinutos),
      );
    }
    return porPersona;
  }
}

// Agrega claves al conjunto de una persona (y lo crea si no existe)
function agregar(mapa: Map<string, Set<string>>, id: string, claves: string[]) {
  const conjunto = mapa.get(id) ?? new Set<string>();
  claves.forEach((c) => conjunto.add(c));
  mapa.set(id, conjunto);
}
