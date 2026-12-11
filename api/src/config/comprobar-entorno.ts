const OBLIGATORIAS = [
  'APP_URL',
  'DATABASE_URL',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'GOOGLE_CALLBACK_URL',
  'JWT_SECRET',
];

// Se ejecuta al arrancar: si falta alguna clave, la API no arranca y dice cuál.
export function comprobarEntorno(entorno: Record<string, unknown>) {
  const faltan = OBLIGATORIAS.filter((nombre) => !entorno[nombre]);
  if (faltan.length > 0) {
    throw new Error(`Faltan valores en api/.env: ${faltan.join(', ')}`);
  }
  // Una clave corta se podría adivinar probando combinaciones
  if (String(entorno.JWT_SECRET).length < 32) {
    throw new Error('JWT_SECRET debe tener al menos 32 caracteres');
  }
  return entorno;
}
