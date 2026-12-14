import { inject, Injectable } from '@angular/core';

import { ApiService } from './api.service';
import { AvisosService } from './avisos.service';
import type { Quedada, ValorRespuesta } from './modelos';

// Responder y cancelar se hace igual desde la pestaña Quedadas y desde
// un grupo, así que está aquí una sola vez. Devuelven true si ha ido bien.
@Injectable({ providedIn: 'root' })
export class AccionesQuedadaService {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisosService);

  async responder(quedada: Quedada, valor: ValorRespuesta) {
    if (quedada.miRespuesta === valor) return false;
    try {
      await this.api.responder(quedada.id, valor);
      await this.avisos.exito(
        valor === 'voy' ? '¡Apuntada! Esa franja queda reservada.' : 'Hecho. Esa franja vuelve a estar libre.',
      );
      return true;
    } catch (error) {
      await this.avisos.error(error);
      return false;
    }
  }

  async cancelar(quedada: Quedada) {
    const seguro = await this.avisos.confirmar(
      'Cancelar quedada',
      'Desaparecerá para todo el grupo.',
      'Cancelar quedada',
    );
    if (!seguro) return false;
    try {
      await this.api.cancelarQuedada(quedada.id);
      await this.avisos.exito('Quedada cancelada');
      return true;
    } catch (error) {
      await this.avisos.error(error);
      return false;
    }
  }
}
