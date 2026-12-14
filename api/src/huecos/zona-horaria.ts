import { Momento } from './calcular-huecos';

// Los horarios se introducen en hora de España.
// El servidor (Render) usa la hora UTC, así que hay que convertirla.
export const ZONA_HORARIA = 'Europe/Madrid';

// Qué fecha y qué hora es en Madrid en un instante dado
export function ahoraEnMadrid(instante = new Date()): Momento {
  // Intl sabe aplicar el horario de verano de cada zona
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_HORARIA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instante);

  const valor = (tipo: string) => partes.find((p) => p.type === tipo)!.value;
  return {
    fecha: `${valor('year')}-${valor('month')}-${valor('day')}`,
    minuto: Number(valor('hour')) * 60 + Number(valor('minute')),
  };
}
