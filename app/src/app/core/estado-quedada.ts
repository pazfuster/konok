import type { Quedada } from './modelos';

// Textos que resumen cómo va una quedada. Se usan en varias pantallas.

export function cuantasVan(q: Quedada) {
  return q.personas.filter((p) => p.respuesta === 'voy').length;
}

export function sinResponder(q: Quedada) {
  return q.personas.filter((p) => p.respuesta === null).length;
}

// 'Sale · 3 van · 1 sin responder'
export function estadoQuedada(q: Quedada) {
  const van = cuantasVan(q);
  const faltan = sinResponder(q);
  if (!q.sale && faltan === 0) return 'No sale: van menos de 2 personas';
  const partes = [`${van} ${van === 1 ? 'va' : 'van'}`];
  if (faltan > 0) partes.push(`${faltan} sin responder`);
  return (q.sale ? 'Sale · ' : '') + partes.join(' · ');
}
