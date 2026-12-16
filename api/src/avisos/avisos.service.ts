import {
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, LessThan, MoreThan, Repository } from 'typeorm';
import { Grupo } from '../grupos/grupo.entity';
import { Miembro } from '../grupos/miembro.entity';
import { esPersona, nombreParaMi } from '../grupos/persona';
import { ZONA_HORARIA } from '../huecos/zona-horaria';
import { Quedada } from '../quedadas/quedada.entity';
import { Usuaria } from '../usuarias/usuaria.entity';
import { Aviso, TipoAviso } from './aviso.entity';
import { PreferenciasDto } from './dto/preferencias.dto';
import { textoQuedada } from './texto-quedada';

const DIA = 24 * 3600 * 1000;
const MAX_AVISOS = 50; // los que se enseñan en la lista
export const DIAS_AVISO_CADUCIDAD = 7; // avisar una semana antes
export const DIAS_SIN_REVISAR = 30;

// Qué ajuste de la usuaria decide si recibe cada tipo de aviso
const AJUSTE_DE_TIPO: Record<TipoAviso, keyof Usuaria> = {
  [TipoAviso.PROPUESTA]: 'avisoPropuestas',
  [TipoAviso.CANCELADA]: 'avisoPropuestas',
  [TipoAviso.NO_PUEDE]: 'avisoNoPuede',
  [TipoAviso.NUEVA_MIEMBRO]: 'avisoNuevaMiembro',
  [TipoAviso.CADUCA]: 'avisoCaducidad',
  [TipoAviso.REVISAR]: 'avisoRevisar',
};

// Nombre del ajuste en la API -> columna de la tabla usuarias
const COLUMNA_DE_PREFERENCIA = {
  propuestas: 'avisoPropuestas',
  noPuede: 'avisoNoPuede',
  nuevaMiembro: 'avisoNuevaMiembro',
  caducidad: 'avisoCaducidad',
  revisar: 'avisoRevisar',
} as const;

// Para que un nombre largo no pase del tamaño de la columna
const recortar = (texto: string, max: number) =>
  texto.length > max ? texto.slice(0, max - 1) + '…' : texto;

// Los avisos de la campana: se crean cuando pasa algo y se leen en la app.
@Injectable()
export class AvisosService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AvisosService.name);

  constructor(
    @InjectRepository(Aviso) private readonly avisos: Repository<Aviso>,
    @InjectRepository(Usuaria)
    private readonly usuarias: Repository<Usuaria>,
    @InjectRepository(Grupo) private readonly grupos: Repository<Grupo>,
    @InjectRepository(Miembro) private readonly miembros: Repository<Miembro>,
  ) {}

  // ---------- Leer y marcar ----------

  async listar(yoId: string) {
    const avisos = await this.avisos.find({
      where: { usuariaId: yoId },
      order: { creadoEn: 'DESC' },
      take: MAX_AVISOS,
    });
    return avisos.map((a) => this.vista(a));
  }

  async noLeidos(yoId: string) {
    const total = await this.avisos.countBy({ usuariaId: yoId, leido: false });
    return { total };
  }

  // Solo se pueden marcar los avisos propios: si no es mío, 404
  async marcarLeido(yoId: string, id: string) {
    const cambio = await this.avisos.update(
      { id, usuariaId: yoId },
      { leido: true },
    );
    if (!cambio.affected) throw new NotFoundException('Aviso no encontrado');
  }

  async marcarTodos(yoId: string) {
    await this.avisos.update(
      { usuariaId: yoId, leido: false },
      { leido: true },
    );
  }

  // ---------- Ajustes ----------

  async preferencias(yoId: string) {
    const u = await this.usuarias.findOneByOrFail({ id: yoId });
    return {
      propuestas: u.avisoPropuestas,
      noPuede: u.avisoNoPuede,
      nuevaMiembro: u.avisoNuevaMiembro,
      caducidad: u.avisoCaducidad,
      revisar: u.avisoRevisar,
    };
  }

  async cambiarPreferencias(yoId: string, datos: PreferenciasDto) {
    const cambios: Partial<Usuaria> = {};
    for (const [clave, columna] of Object.entries(COLUMNA_DE_PREFERENCIA)) {
      const valor = datos[clave as keyof PreferenciasDto];
      if (valor !== undefined) cambios[columna] = valor;
    }
    if (Object.keys(cambios).length > 0) {
      await this.usuarias.update(yoId, cambios);
    }
    return this.preferencias(yoId);
  }

  // ---------- Cuando pasa algo ----------
  // Un aviso que falla nunca debe estropear lo que lo provocó
  // (proponer, responder...), por eso todo va dentro de sinFallar.

  // A todo el grupo menos a quien la propone
  alProponer(quedada: Quedada, autoraId: string) {
    return this.sinFallar(async () => {
      const { grupo, nombre, resto } = await this.contexto(quedada, autoraId);
      await this.crear(resto, TipoAviso.PROPUESTA, {
        texto: `${nombre} te ha propuesto una quedada`,
        detalle: this.detalleQuedada(grupo, quedada),
        grupoId: grupo.id,
        quedadaId: quedada.id,
      });
    });
  }

  // Se llama antes de borrarla. No enlaza a la quedada: ya no existirá.
  alCancelar(quedada: Quedada, autoraId: string) {
    return this.sinFallar(async () => {
      const { grupo, nombre, resto } = await this.contexto(quedada, autoraId);
      await this.crear(resto, TipoAviso.CANCELADA, {
        texto: `${nombre} ha cancelado una quedada`,
        detalle: this.detalleQuedada(grupo, quedada),
        grupoId: grupo.id,
      });
    });
  }

  // Solo a quien la propuso: es quien organiza
  alNoPoder(quedada: Quedada, usuariaId: string) {
    return this.sinFallar(async () => {
      if (quedada.proponenteId === usuariaId) return;
      const { grupo, nombre } = await this.contexto(quedada, usuariaId);
      await this.crear([quedada.proponenteId], TipoAviso.NO_PUEDE, {
        texto: `${nombre} no puede ir`,
        detalle: this.detalleQuedada(grupo, quedada),
        grupoId: grupo.id,
        quedadaId: quedada.id,
      });
    });
  }

  // A la creadora, que es quien invita
  alUnirse(grupoId: string, usuariaId: string) {
    return this.sinFallar(async () => {
      const grupo = await this.grupos.findOneByOrFail({ id: grupoId });
      if (grupo.creadoraId === usuariaId) return;
      const nueva = await this.usuarias.findOneByOrFail({ id: usuariaId });
      await this.crear([grupo.creadoraId], TipoAviso.NUEVA_MIEMBRO, {
        texto: esPersona(grupo)
          ? `${nueva.nombre} ha aceptado tu invitación`
          : `${nueva.nombre} ha entrado en ${grupo.nombre}`,
        detalle: 'Ya podéis ver vuestros huecos en común',
        grupoId,
      });
    });
  }

  // Al renovar un grupo se borran sus avisos de caducidad
  async olvidarCaducidad(grupoId: string) {
    await this.avisos.delete({ grupoId, tipo: TipoAviso.CADUCA });
  }

  // ---------- Avisos de cada día ----------

  // Todos los días a las 10:00 de Madrid
  @Cron('0 10 * * *', { timeZone: ZONA_HORARIA })
  async avisosDeCadaDia() {
    await this.sinFallar(() => this.avisosDiarios());
  }

  // También al arrancar, porque en Render el servidor gratuito se duerme
  onApplicationBootstrap() {
    if (process.env.NODE_ENV !== 'test') void this.avisosDeCadaDia();
  }

  async avisosDiarios(ahora = new Date()) {
    // 1. Grupos que caducan en los próximos 7 días (un aviso por grupo)
    const grupos = await this.grupos.find({
      where: {
        caducaEn: Between(
          ahora,
          new Date(ahora.getTime() + DIAS_AVISO_CADUCIDAD * DIA),
        ),
      },
      relations: { miembros: { usuaria: true } },
    });
    let caducidad = 0;
    for (const grupo of grupos) {
      const yaAvisadas = await this.idsAvisadas({
        tipo: TipoAviso.CADUCA,
        grupoId: grupo.id,
      });
      const fecha = new Intl.DateTimeFormat('es-ES', {
        timeZone: ZONA_HORARIA,
        day: 'numeric',
        month: 'long',
      }).format(grupo.caducaEn);
      // Uno a uno, porque en un vínculo de dos cada una ve el nombre de la otra
      for (const { usuariaId } of grupo.miembros) {
        if (yaAvisadas.has(usuariaId)) continue;
        const nombre = nombreParaMi(grupo, grupo.miembros, usuariaId);
        caducidad += await this.crear([usuariaId], TipoAviso.CADUCA, {
          texto: esPersona(grupo)
            ? `Tu vínculo con ${nombre} caduca pronto`
            : `${nombre} caduca pronto`,
          detalle: `El ${fecha} se borrará con sus quedadas. Quien lo creó puede renovarlo.`,
          grupoId: grupo.id,
        });
      }
    }

    // 2. Quien no ha cambiado su horario en un mes (como mucho uno al mes)
    const haceUnMes = new Date(ahora.getTime() - DIAS_SIN_REVISAR * DIA);
    const sinRevisar = await this.usuarias.find({
      select: { id: true },
      where: { horarioRevisadoEn: LessThan(haceUnMes) },
    });
    const yaAvisadas = await this.idsAvisadas({
      tipo: TipoAviso.REVISAR,
      creadoEn: MoreThan(haceUnMes),
    });
    const revision = await this.crear(
      sinRevisar.map((u) => u.id).filter((id) => !yaAvisadas.has(id)),
      TipoAviso.REVISAR,
      {
        texto: '¿Sigue igual tu horario?',
        detalle:
          'Hace más de un mes que no lo cambias. Si no está al día, los huecos tampoco.',
      },
    );
    return { caducidad, revision };
  }

  // ---------- Ayudantes ----------

  // Crea el aviso para las que lo tienen activado. Devuelve cuántos crea.
  private async crear(
    ids: string[],
    tipo: TipoAviso,
    datos: {
      texto: string;
      detalle: string;
      grupoId?: string;
      quedadaId?: string;
    },
  ) {
    if (ids.length === 0) return 0;
    const quieren = await this.usuarias.find({
      select: { id: true },
      where: { id: In(ids), [AJUSTE_DE_TIPO[tipo]]: true },
    });
    if (quieren.length === 0) return 0;
    await this.avisos.insert(
      quieren.map((u) => ({
        usuariaId: u.id,
        tipo,
        texto: recortar(datos.texto, 120),
        detalle: recortar(datos.detalle, 160),
        grupoId: datos.grupoId ?? null,
        quedadaId: datos.quedadaId ?? null,
      })),
    );
    return quieren.length;
  }

  // El grupo, el nombre de quien hace algo y el resto de miembros
  private async contexto(quedada: Quedada, usuariaId: string) {
    const grupo = await this.grupos.findOneByOrFail({ id: quedada.grupoId });
    const usuaria = await this.usuarias.findOneByOrFail({ id: usuariaId });
    const miembros = await this.miembros.findBy({ grupoId: grupo.id });
    return {
      grupo,
      nombre: usuaria.nombre,
      resto: miembros.map((m) => m.usuariaId).filter((id) => id !== usuariaId),
    };
  }

  private detalleQuedada(grupo: Grupo, quedada: Quedada) {
    const cuando = textoQuedada(
      quedada.fecha,
      quedada.minutoInicio,
      quedada.duracionMinutos,
    );
    // En un vínculo de dos, el texto del aviso ya dice quién es
    return esPersona(grupo) ? cuando : `${grupo.nombre} · ${cuando}`;
  }

  private async idsAvisadas(where: Parameters<Repository<Aviso>['findBy']>[0]) {
    const avisos = await this.avisos.find({
      select: { usuariaId: true },
      where,
    });
    return new Set(avisos.map((a) => a.usuariaId));
  }

  private async sinFallar(tarea: () => Promise<unknown>) {
    try {
      await tarea();
    } catch (error) {
      this.logger.error('No se pudo crear un aviso', error);
    }
  }

  // Lo que recibe la app. "enlace" es la pantalla que se abre al tocarlo.
  private vista(a: Aviso) {
    let enlace: string | null = null;
    if (a.tipo === TipoAviso.REVISAR) enlace = '/mi-horario';
    else if (a.quedadaId) enlace = `/quedadas/${a.quedadaId}`;
    else if (a.grupoId) enlace = `/inicio/grupos/${a.grupoId}`;
    return {
      id: a.id,
      tipo: a.tipo,
      texto: a.texto,
      detalle: a.detalle,
      enlace,
      leido: a.leido,
      creadoEn: a.creadoEn,
    };
  }
}
