// Si alguien abre un enlace de invitación sin haber entrado, guardamos el
// código mientras inicia sesión con Google y luego la llevamos al grupo.
// Solo se guarda el código, nada más.

const CLAVE = 'konok_invitacion';
const FORMATO = /^[A-Za-z0-9_-]{43}$/;

export function guardarInvitacionPendiente(codigo: string) {
  if (FORMATO.test(codigo)) {
    localStorage.setItem(CLAVE, codigo);
  }
}

// Devuelve el código guardado (si hay) y lo borra
export function tomarInvitacionPendiente() {
  const codigo = localStorage.getItem(CLAVE);
  localStorage.removeItem(CLAVE);
  return codigo && FORMATO.test(codigo) ? codigo : null;
}
