import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, Repository } from 'typeorm';
import { Grupo } from '../grupos/grupo.entity';
import { Miembro } from '../grupos/miembro.entity';
import { CambioSemana } from '../horario/cambio-semana.entity';
import { FranjaOcupada } from '../horario/franja-ocupada.entity';
import { Usuaria } from '../usuarias/usuaria.entity';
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
    @InjectRepository(CambioSemana)
    private readonly cambios: Repository<CambioSemana>,
    @InjectRepository(Usuaria)
    private readonly usuarias: Repository<Usuaria>,
  ) {}

  // yoId: quien lo pide, solo para decirle si ella misma está en pausa
  async huecosDelGrupo(grupo: Grupo, duracionMinima: number, yoId?: string) {
    const ahora = ahoraEnMadrid();
    const lunes = lunesDeLaSemana(ahora.fecha);
    const hasta = sumarDias(lunes, SEMANAS * 7 - 1);
    const ids = await this.idsDeMiembros(grupo);

    const [ocupadas, bloqueadas, cambios, usuarias] = await Promise.all([
      this.franjasOcupadas(ids),
      this.franjasBloqueadas(ids, lunes, hasta),
      this.cambiosDeSemana(ids, lunes, hasta),
      this.usuarias.find({
        select: {
          id: true,
          disponibleDesde: true,
          disponibleHasta: true,
          pausada: true,
          numBases: true,
          lunesBaseA: true,
        },
        where: { id: In(ids) },
      }),
    ]);
    const disponibilidad = new Map(usuarias.map((u) => [u.id, u]));

    // Las franjas de cada persona, solo para contar quién está libre.
    // Las personas no llevan nombre: son anónimas dentro del cálculo.
    const personas: Persona[] = ids.map((id) => ({
      ...basesDe(ocupadas.get(id), disponibilidad.get(id)),
      bloqueadas: bloqueadas.get(id) ?? new Set(),
      cambios: cambios.get(id) ?? new Map(),
      desde: disponibilidad.get(id)?.disponibleDesde,
      hasta: disponibilidad.get(id)?.disponibleHasta,
      pausada: disponibilidad.get(id)?.pausada,
    }));

    const semanas = calcularHuecos({ ahora, personas, duracionMinima });
    // La respuesta solo lleva los huecos: nada de nadie en concreto
    // (salvo si yo misma estoy en pausa, para explicarme por qué no hay)
    return {
      duracionMinima,
      enPausa: yoId ? (disponibilidad.get(yoId)?.pausada ?? false) : false,
      semanas,
    };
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

  // Franjas de la semana base ocupadas, agrupadas por persona.
  // Las actividades (qué hace cada una) no se leen nunca.
  private async franjasOcupadas(ids: string[]) {
    const filas = await this.franjas.find({
      select: {
        usuariaId: true,
        base: true,
        diaSemana: true,
        minutoInicio: true,
      },
      where: { usuariaId: In(ids) },
    });
    // usuaria -> [franjas de la A, de la B, de la C, de la D]
    const porPersona = new Map<string, Set<string>[]>();
    for (const f of filas) {
      if (!porPersona.has(f.usuariaId)) {
        porPersona.set(
          f.usuariaId,
          [0, 1, 2, 3].map(() => new Set<string>()),
        );
      }
      porPersona
        .get(f.usuariaId)!
        [f.base].add(`${f.diaSemana}-${f.minutoInicio}`);
    }
    return porPersona;
  }

  // Cambios "solo esta semana" de cada persona: 'fecha-minuto' -> ocupada
  private async cambiosDeSemana(ids: string[], desde: string, hasta: string) {
    const filas = await this.cambios.find({
      select: {
        usuariaId: true,
        fecha: true,
        minutoInicio: true,
        actividadId: true,
      },
      where: { usuariaId: In(ids), fecha: Between(desde, hasta) },
    });
    const porPersona = new Map<string, Map<string, boolean>>();
    for (const c of filas) {
      const mapa = porPersona.get(c.usuariaId) ?? new Map<string, boolean>();
      mapa.set(`${c.fecha}-${c.minutoInicio}`, c.actividadId !== null);
      porPersona.set(c.usuariaId, mapa);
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

// La base A y, si su horario rota, las demás bases y desde cuándo
function basesDe(
  bases: Set<string>[] | undefined,
  yo: { numBases: number; lunesBaseA: string | null } | undefined,
): Pick<Persona, 'ocupadas' | 'rotacion'> {
  const vacias = [0, 1, 2, 3].map(() => new Set<string>());
  const [a, ...otras] = bases ?? vacias;
  if (!yo || yo.numBases <= 1 || !yo.lunesBaseA) return { ocupadas: a };
  return {
    ocupadas: a,
    rotacion: { otras: otras.slice(0, yo.numBases - 1), lunesA: yo.lunesBaseA },
  };
}
