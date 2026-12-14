import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';

import { AuthService } from './auth.service';
import { tomarInvitacionPendiente } from './invitacion-pendiente';

// Guard de Angular: solo deja entrar en las pantallas privadas con sesión.
// (La seguridad de verdad está en la API: esto solo evita pantallas vacías.)
export const sesionGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.usuaria() && !(await auth.cargar())) {
    return router.parseUrl('/entrar');
  }

  // Si venía de un enlace de invitación, la llevamos a él
  const codigo = tomarInvitacionPendiente();
  if (codigo) {
    return router.parseUrl(`/unirse/${codigo}`);
  }
  return true;
};
