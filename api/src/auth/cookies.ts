import type { CookieOptions } from 'express';

export const COOKIE_SESION = 'konok_sesion';
export const COOKIE_ESTADO = 'konok_estado';
export const DIAS_SESION = 7;
// Una invitada no puede volver a entrar si pierde la sesión (no tiene
// cuenta), así que su sesión dura más
export const DIAS_SESION_INVITADA = 90;

export function opcionesCookie(): CookieOptions {
  return {
    httpOnly: true, // JavaScript no puede leerla: protege de ataques XSS
    sameSite: 'lax', // no viaja en peticiones de otras webs: protege de CSRF
    secure: process.env.NODE_ENV === 'production', // en internet, solo por HTTPS
  };
}
