// Funciones para mostrar horas y fechas en español.
// Las fechas 'AAAA-MM-DD' se tratan en UTC para que la zona horaria
// del móvil no cambie el día.

export const ZONA = 'Europe/Madrid';

// 480 -> '8:00', 1110 -> '18:30', 1440 -> '24:00'
export function horaTexto(minutos: number) {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return `${horas}:${String(resto).padStart(2, '0')}`;
}

// 90 -> '1 h 30 min'
export function duracionTexto(minutos: number) {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${resto} min`;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}

function formatear(fecha: string, opciones: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('es-ES', { ...opciones, timeZone: 'UTC' }).format(new Date(`${fecha}T00:00:00Z`));
}

function mayuscula(texto: string) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// '2026-12-21' -> 'Lunes 21 de diciembre'
export function fechaLarga(fecha: string) {
  return mayuscula(formatear(fecha, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''));
}

// '2026-12-21' -> 'Lun 21 dic'
export function fechaCorta(fecha: string) {
  return mayuscula(formatear(fecha, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/[,.]/g, ''));
}

// '2026-12-14' -> '14 – 20 dic'
export function rangoSemana(lunes: string) {
  const domingo = new Date(`${lunes}T00:00:00Z`);
  domingo.setUTCDate(domingo.getUTCDate() + 6);
  const fin = domingo.toISOString().slice(0, 10);
  const mes = (f: string) => formatear(f, { month: 'short' }).replace('.', '');
  const dia = (f: string) => formatear(f, { day: 'numeric' });
  return mes(lunes) === mes(fin)
    ? `${dia(lunes)} – ${dia(fin)} ${mes(fin)}`
    : `${dia(lunes)} ${mes(lunes)} – ${dia(fin)} ${mes(fin)}`;
}

// Un instante ISO (como caducaEn) -> '14 de enero de 2027'
export function diaDeInstante(iso: string) {
  return new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: ZONA }).format(
    new Date(iso),
  );
}

// La fecha de hoy en España: 'AAAA-MM-DD'
export function hoyEnMadrid(instante = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(instante);
}

// Hasta qué minuto de ese día ya ha pasado el tiempo, en medias horas enteras.
// A las 14:10 de hoy -> 870 (14:30). Un día pasado -> 1440. Uno futuro -> 0.
// Es la misma regla que usa el servidor para no ofrecer huecos en el pasado.
export function pasadoHasta(fecha: string, instante = new Date()) {
  const hoy = hoyEnMadrid(instante);
  if (fecha < hoy) return 1440;
  if (fecha > hoy) return 0;
  const hora = new Intl.DateTimeFormat('en-GB', {
    timeZone: ZONA,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(instante);
  const [horas, minutos] = hora.split(':').map(Number);
  return Math.ceil((horas * 60 + minutos) / 30) * 30;
}

// '2026-12-14' + 3 -> '2026-12-17'
export function sumarDias(fecha: string, dias: number) {
  const dia = new Date(`${fecha}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() + dias);
  return dia.toISOString().slice(0, 10);
}

// El lunes de la semana de esa fecha: '2026-12-17' (jueves) -> '2026-12-14'
export function lunesDe(fecha: string) {
  const diaSemana = new Date(`${fecha}T00:00:00Z`).getUTCDay(); // 0 = domingo
  return sumarDias(fecha, -((diaSemana + 6) % 7));
}

// Días que hay de una fecha a otra: ('2026-12-14', '2026-12-17') -> 3
export function diasEntre(desde: string, hasta: string) {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000);
}

// '2026-12-15' -> 'MAR' (para la etiqueta del día en las listas)
export function diaSemanaCorto(fecha: string) {
  return formatear(fecha, { weekday: 'short' }).replace('.', '').toUpperCase();
}

// '2026-12-15' -> 15
export function numeroDeDia(fecha: string) {
  return Number(fecha.slice(8));
}

// Cuánto hace de un instante: 'ahora', 'hace 5 min', 'hace 3 h', 'ayer', 'hace 4 días'
export function haceCuanto(iso: string, ahora = new Date()) {
  const minutos = Math.floor((ahora.getTime() - new Date(iso).getTime()) / 60000);
  if (minutos < 1) return 'ahora';
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  return dias === 1 ? 'ayer' : `hace ${dias} días`;
}

// El mensaje que acompaña al enlace de invitación al compartirlo
export function textoInvitacion(nombreGrupo: string, maxPersonas: number) {
  const aDonde = maxPersonas === 2 ? 'Conéctate conmigo' : `Únete a «${nombreGrupo}»`;
  return `${aDonde} en KONOK para ver cuándo podemos quedar:`;
}
