import { Injectable, signal } from '@angular/core';

const CLAVE = 'konok_tema';

// Modo claro u oscuro. Se guarda en el móvil (localStorage).
// La primera vez se usa el que tenga el sistema.
@Injectable({ providedIn: 'root' })
export class TemaService {
  readonly oscuro = signal(false);

  iniciar() {
    const guardado = localStorage.getItem(CLAVE);
    const delSistema = window.matchMedia('(prefers-color-scheme: dark)').matches;
    this.aplicar(guardado ? guardado === 'oscuro' : delSistema);
  }

  cambiar(oscuro: boolean) {
    localStorage.setItem(CLAVE, oscuro ? 'oscuro' : 'claro');
    this.aplicar(oscuro);
  }

  private aplicar(oscuro: boolean) {
    this.oscuro.set(oscuro);
    // Ionic cambia todos sus colores con esta clase en <html>
    document.documentElement.classList.toggle('ion-palette-dark', oscuro);
  }
}
