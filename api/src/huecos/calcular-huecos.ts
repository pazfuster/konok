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
  huecos: Hueco[];
}

export interface DatosCalculo {
  ahora: Momento;
  // Franjas de la semana tipo ocupadas por ALGUNA persona del grupo: '1-480'
  ocupadas: Set<string>;
  // Franjas de fechas concretas bloqueadas por una quedada: '2026-12-14-480'
  bloqueadas: Set<string>;
  duracionMinima: number;
}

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
        huecos: huecosDelDia(fecha, d + 1, datos),
      });
    }
    semanas.push({ inicio: dias[0].fecha, dias });
  }
  return semanas;
}

// Recorre las 32 medias horas del día y junta las libres que van seguidas
function huecosDelDia(fecha: string, diaSemana: number, datos: DatosCalculo) {
  const huecos: Hueco[] = [];
  let inicio: number | null = null; // dónde empieza el hueco que estamos midiendo

  // Llegamos hasta ULTIMO_MINUTO para cerrar el último hueco del día
  for (let m = PRIMER_MINUTO; m <= ULTIMO_MINUTO; m += MINUTOS_FRANJA) {
    const libre =
      m < ULTIMO_MINUTO &&
      !yaHaPasado(fecha, m, datos.ahora) &&
      !datos.ocupadas.has(`${diaSemana}-${m}`) &&
      !datos.bloqueadas.has(`${fecha}-${m}`);

    if (libre && inicio === null) {
      inicio = m; // empieza un hueco
    } else if (!libre && inicio !== null) {
      // termina un hueco: lo guardamos si es lo bastante largo
      if (m - inicio >= datos.duracionMinima) {
        huecos.push({ inicio, fin: m });
      }
      inicio = null;
    }
  }
  return huecos;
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
