const DIAS = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
];
const MESES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

// 1170 -> '19:30'
export function hora(minuto: number) {
  return `${Math.floor(minuto / 60)}:${String(minuto % 60).padStart(2, '0')}`;
}

// ('2026-12-19', 1200, 120) -> 'sábado 19 dic, 20:00 – 22:00'
export function textoQuedada(
  fecha: string,
  minutoInicio: number,
  duracionMinutos: number,
) {
  const [a, m, d] = fecha.split('-').map(Number);
  // En UTC para que la zona horaria del servidor no cambie el día
  const dia = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  return `${DIAS[dia]} ${d} ${MESES[m - 1]}, ${hora(minutoInicio)} – ${hora(minutoInicio + duracionMinutos)}`;
}
