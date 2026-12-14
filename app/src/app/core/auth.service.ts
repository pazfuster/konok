import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';

import { ApiService } from './api.service';
import type { Usuaria } from './modelos';

// Quién ha iniciado sesión. La app nunca ve el JWT: va en una cookie
// httpOnly que el navegador envía solo. Para saber si hay sesión,
// se lo preguntamos a la API (GET /auth/yo).
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  // signal: un valor que, al cambiar, actualiza las pantallas que lo usan
  readonly usuaria = signal<Usuaria | null>(null);

  // Devuelve true si hay sesión
  async cargar() {
    try {
      this.usuaria.set(await this.api.yo());
      return true;
    } catch {
      this.usuaria.set(null);
      return false;
    }
  }

  // Ir a Google. Es una navegación normal, no una petición: Google tiene
  // que mostrar su pantalla y después devolvernos a la API.
  entrar() {
    window.location.href = '/api/auth/google';
  }

  async salir() {
    try {
      await this.api.salir();
    } finally {
      this.usuaria.set(null);
      await this.router.navigateByUrl('/entrar', { replaceUrl: true });
    }
  }

  // Borra la cuenta. Si falla, lanza el error para que se muestre.
  async borrarCuenta() {
    await this.api.borrarCuenta();
    this.usuaria.set(null);
    await this.router.navigateByUrl('/entrar', { replaceUrl: true });
  }
}
