import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { RefresherCustomEvent, ViewWillEnter } from '@ionic/angular';
import {
  IonContent,
  IonHeader,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';

import { FilaQuedadaComponent } from '../../componentes/fila-quedada/fila-quedada.component';
import { AccionesQuedadaService } from '../../core/acciones-quedada.service';
import { ApiService } from '../../core/api.service';
import { AvisosService } from '../../core/avisos.service';
import { ContadoresService } from '../../core/contadores.service';
import { fechaCorta, horaTexto } from '../../core/formato';
import type { MisQuedadas, Quedada, ValorRespuesta } from '../../core/modelos';

// La pestaña Quedadas: pendientes de responder, próximas y pasadas
@Component({
  selector: 'app-quedadas',
  templateUrl: 'quedadas.page.html',
  styleUrls: ['quedadas.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonSpinner,
    RouterLink,
    FilaQuedadaComponent,
  ],
})
export class QuedadasPage implements ViewWillEnter {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisosService);
  private readonly acciones = inject(AccionesQuedadaService);
  private readonly contadores = inject(ContadoresService);

  readonly datos = signal<MisQuedadas | null>(null);
  readonly verPasadas = signal(false);

  // 'Mar 15 dic · 18:00 – 20:00'
  cuando(q: Quedada) {
    return `${fechaCorta(q.fecha)} · ${horaTexto(q.minutoInicio)} – ${horaTexto(q.minutoInicio + q.duracionMinutos)}`;
  }

  async ionViewWillEnter() {
    await this.cargar();
  }

  async cargar(evento?: RefresherCustomEvent) {
    try {
      const datos = await this.api.misQuedadas();
      this.datos.set(datos);
      this.contadores.sinResponder.set(datos.pendientes.length);
    } catch (error) {
      await this.avisos.error(error);
    } finally {
      await evento?.target.complete();
    }
  }

  // Responder directamente desde la tarjeta de pendientes
  async responder(quedada: Quedada, valor: ValorRespuesta) {
    if (await this.acciones.responder(quedada, valor)) await this.cargar();
  }
}
