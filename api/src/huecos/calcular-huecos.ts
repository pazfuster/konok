// Cálculo de los huecos comunes de un grupo.
// Es una función "pura": no consulta la base de datos ni la hora real,
// todo lo recibe como parámetro. Por eso es muy fácil de testear.

export const PRIMER_MINUTO = 8 * 60; // 8:00 -> 480
export const ULTIMO_MINUTO = 24 * 60; // 24:00 -> 1440
export const MINUTOS_FRANJA = 30;
export const SEMANAS = 4; // la actual y las 3 siguientes

// Un momento en "hora de pared" de Madrid: fecha y minutos desde las 00:00
export interface Momento {
  fecha: string; // 'AAAA-MM-DD'
  minuto: number;
}

export interface Hueco {
  inicio: number; // minutos desde las 00:00
  fin: number;
}

export interface DiaConHuecos {
  fecha: string;
  diaSemana: number; // 1 = lunes ... 7 = domingo
  huecos: Hueco[]; // libres todas las personas
  faltaUna: Hueco[]; // libres todas menos una (solo en grupos de 3 o más)
}

// Lo que hace falta saber de cada persona del grupo. El servidor lo usa
// para contar, pero nunca lo devuelve: la respuesta solo lleva huecos.
export interface Persona {
  // Franjas de su semana base (la A) que tiene ocupadas: '1-480' = lunes 8:00
  ocupadas: Set<string>;
  // Solo si su horario rota: las bases B, C, D (con las mismas claves) y
  // el lunes de una semana en la que tocó la A
  rotacion?: { otras: Set<string>[]; lunesA: string };
  // Franjas de fechas concretas en las que va a una quedada: '2026-12-14-480'
  bloqueadas: Set<string>;
  // Cambios "solo esta semana": '2026-12-14-480' -> true (ocupada) o
  // false (libre aunque en la semana base esté ocupada)
  cambios?: Map<string, boolean>;
  // Franja en la que está disponible para quedar (por defecto, todo el día)
  desde?: number;
  hasta?: number;
  // Disponibilidad en pausa: nunca aparece libre
  pausada?: boolean;
}

// ¿Está libre esta persona en esa media hora de esa fecha?
export function estaLibre(
  p: Persona,
  fecha: string,
  diaSemana: number,
  minuto: number,
) {
  if (p.pausada) return false;
  if (minuto < (p.desde ?? PRIMER_MINUTO)) return false;
  if (minuto >= (p.hasta ?? ULTIMO_MINUTO)) return false;
  if (p.bloqueadas.has(`${fecha}-${minuto}`)) return false;
  // Si esa semana tiene un cambio, manda el cambio; si no, la semana base
  // que le toque esa semana
  const cambio = p.cambios?.get(`${fecha}-${minuto}`);
  const ocupada = cambio ?? baseDe(p, fecha).has(`${diaSemana}-${minuto}`);
  return !ocupada;
}

// Las franjas ocupadas de la semana base que le toca esa fecha
function baseDe(p: Persona, fecha: string) {
  if (!p.rotacion) return p.ocupadas;
  const n = p.rotacion.otras.length + 1;
  const base = baseDeLaSemana(p.rotacion.lunesA, fecha, n);
  return base === 0 ? p.ocupadas : p.rotacion.otras[base - 1];
}

// Qué base toca (0 = A, 1 = B...) la semana de esa fecha, si la A tocó la
// semana de "lunesA" y se turnan "numBases" bases: A, B, A, B...
export function baseDeLaSemana(
  lunesA: string,
  fecha: string,
  numBases: number,
) {
  const DIA = 24 * 60 * 60 * 1000;
  const semanas = Math.round(
    (Date.parse(lunesDeLaSemana(fecha)) - Date.parse(lunesDeLaSemana(lunesA))) /
      (7 * DIA),
  );
  // % de JavaScript puede dar negativo (semanas antes de lunesA): lo corregimos
  return ((semanas % numBases) + numBases) % numBases;
}

export interface DatosCalculo {
  ahora: Momento;
  personas: Persona[];
  duracionMinima: number;
}

// A partir de 3 personas se enseña dónde falta solo una
export const MINIMO_PARA_FALTA_UNA = 3;

export function calcularHuecos(datos: DatosCalculo) {
  const lunes = lunesDeLaSemana(datos.ahora.fecha);
  const semanas: { inicio: string; dias: DiaConHuecos[] }[] = [];

  for (let s = 0; s < SEMANAS; s++) {
    const dias: DiaConHuecos[] = [];
    for (let d = 0; d < 7; d++) {
      const fecha = sumarDias(lunes, s * 7 + d);
      dias.push({
        fecha,
        diaSemana: d + 1,
        ...huecosDelDia(fecha, d + 1, datos),
      });
    }
    semanas.push({ inicio: dias[0].fecha, dias });
  }
  return semanas;
}

// Recorre las 32 medias horas del día, cuenta cuántas personas están
// libres en cada una y junta las que van seguidas
function huecosDelDia(fecha: string, diaSemana: number, datos: DatosCalculo) {
  const total = datos.personas.length;
  const tramos = { todas: [] as Hueco[], faltaUna: [] as Hueco[] };
  let actual: { tipo: 'todas' | 'faltaUna'; inicio: number } | null = null;

  // Llegamos hasta ULTIMO_MINUTO para cerrar el último tramo del día
  for (let m = PRIMER_MINUTO; m <= ULTIMO_MINUTO; m += MINUTOS_FRANJA) {
    let tipo: 'todas' | 'faltaUna' | null = null;
    if (m < ULTIMO_MINUTO && !yaHaPasado(fecha, m, datos.ahora)) {
      const libres = datos.personas.filter((p) =>
        estaLibre(p, fecha, diaSemana, m),
      ).length;
      if (libres === total) tipo = 'todas';
      else if (libres === total - 1 && total >= MINIMO_PARA_FALTA_UNA)
        tipo = 'faltaUna';
    }

    if (actual && actual.tipo !== tipo) {
      // termina un tramo: lo guardamos
      tramos[actual.tipo].push({ inicio: actual.inicio, fin: m });
      actual = null;
    }
    if (tipo && !actual) {
      actual = { tipo, inicio: m }; // empieza un tramo
    }
  }

  return {
    // Los huecos tienen que durar al menos lo que pide el filtro
    huecos: tramos.todas.filter(
      (h) => h.fin - h.inicio >= datos.duracionMinima,
    ),
    faltaUna: tramos.faltaUna,
  };
}

// Una franja ha pasado si empieza antes de este momento
function yaHaPasado(fecha: string, minuto: number, ahora: Momento) {
  // Las fechas 'AAAA-MM-DD' se pueden comparar como texto
  return (
    fecha < ahora.fecha || (fecha === ahora.fecha && minuto < ahora.minuto)
  );
}

// Las claves de las medias horas que ocupa un plan: '2026-12-14-600', ...
export function clavesDeFranjas(
  fecha: string,
  minutoInicio: number,
  duracionMinutos: number,
) {
  const claves: string[] = [];
  for (
    let m = minutoInicio;
    m < minutoInicio + duracionMinutos;
    m += MINUTOS_FRANJA
  ) {
    claves.push(`${fecha}-${m}`);
  }
  return claves;
}

// ¿Cabe un plan entero dentro de alguno de los huecos?
export function cabeEnUnHueco(
  huecos: Hueco[],
  minutoInicio: number,
  duracionMinutos: number,
) {
  return huecos.some(
    (h) => h.inicio <= minutoInicio && minutoInicio + duracionMinutos <= h.fin,
  );
}

// ---------- Fechas sin horas ni zonas horarias ----------
// Trabajamos en UTC solo para sumar días al calendario; así el cambio
// de hora (horario de verano) no nos puede descuadrar nada.

export function sumarDias(fecha: string, dias: number) {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function lunesDeLaSemana(fecha: string) {
  const diaJs = new Date(`${fecha}T00:00:00Z`).getUTCDay(); // 0 = domingo
  const diasDesdeLunes = (diaJs + 6) % 7; // lunes 0 ... domingo 6
  return sumarDias(fecha, -diasDesdeLunes);
}
