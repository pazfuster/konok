import { Component, DestroyRef, inject, signal } from '@angular/core';
import { NavigationEnd, NavigationError, Router } from '@angular/router';
import { IonApp, IonRouterOutlet, IonSpinner } from '@ionic/angular';
import { filter, take } from 'rxjs';

import { TemaService } from './core/tema.service';

// Si la primera pantalla tarda más que esto, explicamos por qué
const ESPERA_LARGA_MS = 4000;

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  imports: [IonApp, IonRouterOutlet, IonSpinner],
})
export class AppComponent {
  // Pantalla de carga: se ve hasta que aparece la primera pantalla.
  // Antes de enseñarla, el guard pregunta a la API si hay sesión, y si el
  // servidor gratuito de Render está dormido tarda alrededor de un minuto.
  readonly cargando = signal(true);
  readonly tardaMucho = signal(false);

  constructor() {
    // Aplica el modo claro u oscuro nada más abrir la app
    inject(TemaService).iniciar();

    const temporizador = setTimeout(() => this.tardaMucho.set(true), ESPERA_LARGA_MS);

    // NavigationCancel no cuenta: salta cuando el guard redirige a /entrar,
    // y justo después empieza otra navegación.
    const primeraPantalla = inject(Router)
      .events.pipe(
        filter((evento) => evento instanceof NavigationEnd || evento instanceof NavigationError),
        take(1),
      )
      .subscribe(() => {
        clearTimeout(temporizador);
        this.cargando.set(false);
      });

    inject(DestroyRef).onDestroy(() => {
      clearTimeout(temporizador);
      primeraPantalla.unsubscribe();
    });
  }
}
