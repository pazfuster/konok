import type { HttpInterceptorFn } from '@angular/common/http';
import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

// Interceptor: revisa TODAS las respuestas de la API.
// Si alguna dice 401 (sin sesión o caducada), volvemos a la pantalla de entrar.
export const sesionCaducadaInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  const router = inject(Router);
  return siguiente(peticion).pipe(
    catchError((error: unknown) => {
      const esComprobarSesion = peticion.url.endsWith('/auth/yo');
      if (error instanceof HttpErrorResponse && error.status === 401 && !esComprobarSesion) {
        void router.navigateByUrl('/entrar', { replaceUrl: true });
      }
      return throwError(() => error);
    }),
  );
};
