import { inject, Injectable, signal } from '@angular/core';

import { ApiService } from './api.service';

// Los números que se ven fuera de su pantalla: los avisos sin leer
// (la campana de Inicio) y las quedadas sin responder (el punto de
// la pestaña Quedadas). Las pantallas los actualizan al cargar datos.
@Injectable({ providedIn: 'root' })
export class ContadoresService {
  private readonly api = inject(ApiService);

  readonly avisosSinLeer = signal(0);
  readonly sinResponder = signal(0);

  // Pide los dos a la API. Si falla, se quedan como estaban.
  async actualizar() {
    try {
      const [avisos, quedadas] = await Promise.all([this.api.avisosSinLeer(), this.api.misQuedadas()]);
      this.avisosSinLeer.set(avisos.total);
      this.sinResponder.set(quedadas.pendientes.length);
    } catch {
      // no es importante: se volverá a intentar al cambiar de pantalla
    }
  }
}
