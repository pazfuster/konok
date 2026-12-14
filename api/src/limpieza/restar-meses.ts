// Resta meses a una fecha 'AAAA-MM-DD' y devuelve otra 'AAAA-MM-DD'.
// Se calcula en UTC para que el horario de verano no mueva el día.
export function restarMeses(fecha: string, meses: number) {
  const dia = new Date(`${fecha}T00:00:00Z`);
  dia.setUTCMonth(dia.getUTCMonth() - meses);
  return dia.toISOString().slice(0, 10);
}
