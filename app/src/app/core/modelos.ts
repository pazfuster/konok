// Los tipos de datos que devuelve la API. Así TypeScript nos avisa
// si usamos un campo que no existe.

export interface Usuaria {
  nombre: string;
  email: string | null; // null si es invitada
  invitada: boolean; // entró sin cuenta, solo con su nombre
}

// ---------- Mi horario ----------

export interface Actividad {
  id: string;
  nombre: string;
  color: string;
}

export interface Franja {
  base?: number; // semana base: 0 = A, 1 = B... (si no rota, siempre la A)
  diaSemana: number; // 1 = lunes ... 7 = domingo
  minutoInicio: number; // minutos desde las 00:00
  actividadId: string;
}

// Un cambio "solo esta semana": actividadId null = libre esa media hora
export interface CambioSemana {
  fecha: string; // 'AAAA-MM-DD'
  minutoInicio: number;
  actividadId: string | null;
}

// "Disponible para quedar" (minutos desde las 00:00) y la pausa
export interface Disponibilidad {
  desde: number;
  hasta: number;
  pausada: boolean;
}

export interface Horario {
  actividades: Actividad[];
  franjas: Franja[];
  cambios: CambioSemana[];
  disponibilidad: Disponibilidad;
  rotacion: Rotacion;
}

// Horario rotativo: cuántas semanas base se turnan y cuál toca esta semana
export interface Rotacion {
  numBases: number; // 1 = no rota
  baseEstaSemana: number; // 0 = A, 1 = B...
}

// ---------- Grupos ----------

export type DuracionVinculo = '1s' | '1m' | '3m' | '6m' | '1a';

export interface Grupo {
  id: string;
  nombre: string; // en un vínculo de dos, el de la otra persona
  esPersona: boolean; // vínculo de dos: sale en "Personas"
  sinCuenta: boolean; // la otra persona del vínculo entró sin cuenta
  color: string;
  maxPersonas: number;
  numMiembros: number;
  caducaEn: string; // fecha y hora en formato ISO
  soyCreadora: boolean;
}

export interface Miembro {
  nombre: string;
  esCreadora: boolean;
  soyYo: boolean;
}

export interface GrupoDetalle extends Grupo {
  miembros: Miembro[];
}

export interface NuevoGrupo {
  nombre: string;
  duracion: DuracionVinculo;
  maxPersonas: number;
  color: string;
}

export interface Invitacion {
  id: string;
  enlace: string;
  caducaEn: string;
}

export interface VistaInvitacion {
  grupo: {
    nombre: string;
    color: string;
    creadora: string;
    numMiembros: number;
    maxPersonas: number;
  };
  yaSoyMiembro: boolean;
}

// ---------- Huecos ----------

export interface Hueco {
  inicio: number;
  fin: number;
}

export interface DiaConHuecos {
  fecha: string; // 'AAAA-MM-DD'
  diaSemana: number;
  huecos: Hueco[]; // libres todas
  faltaUna: Hueco[]; // libres todas menos una (grupos de 3 o más)
}

export interface Huecos {
  duracionMinima: number;
  enPausa: boolean; // yo misma tengo la disponibilidad en pausa
  semanas: { inicio: string; dias: DiaConHuecos[] }[];
}

// ---------- Quedadas ----------

export type ValorRespuesta = 'voy' | 'no_puedo';

export interface Quedada {
  id: string;
  grupo: { id: string; nombre: string; color: string };
  fecha: string;
  minutoInicio: number;
  duracionMinutos: number;
  lugar: string | null;
  propuestaPor: string;
  soyProponente: boolean;
  miRespuesta: ValorRespuesta | null;
  van: string[];
  noPueden: string[];
  personas: { nombre: string; soyYo: boolean; respuesta: ValorRespuesta | null }[];
  sale: boolean;
  empezada: boolean;
}

export interface NuevaQuedada {
  fecha: string;
  minutoInicio: number;
  duracionMinutos: number;
  lugar?: string;
}

export interface MisQuedadas {
  pendientes: Quedada[];
  proximas: Quedada[];
  pasadas: Quedada[];
}

// ---------- Avisos (la campana) ----------

export type TipoAviso = 'propuesta' | 'cancelada' | 'no_puede' | 'nueva_miembro' | 'caduca' | 'revisar';

export interface Aviso {
  id: string;
  tipo: TipoAviso;
  texto: string;
  detalle: string;
  enlace: string | null; // la pantalla que se abre al tocarlo
  leido: boolean;
  creadoEn: string;
}

export interface PreferenciasAvisos {
  propuestas: boolean;
  noPuede: boolean;
  nuevaMiembro: boolean;
  caducidad: boolean;
  revisar: boolean;
}
