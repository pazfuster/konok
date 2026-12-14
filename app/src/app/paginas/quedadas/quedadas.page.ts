import { Component, computed, inject, signal } from '@angular/core';
import type { RefresherCustomEvent, ViewWillEnter } from '@ionic/angular';
import {
  IonContent,
  IonHeader,
  IonLabel,
  IonRefresher,
  IonRefresherContent,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';

import { TarjetaQuedadaComponent } from '../../componentes/tarjeta-quedada/tarjeta-quedada.component';
import { AccionesQuedadaService } from '../../core/acciones-quedada.service';
import { ApiService } from '../../core/api.service';
import { AvisosService } from '../../core/avisos.service';
import type { MisQuedadas, Quedada, ValorRespuesta } from '../../core/modelos';

type Seccion = keyof MisQuedadas; // 'pendientes' | 'proximas' | 'pasadas'

@Component({
  selector: 'app-quedadas',
  templateUrl: 'quedadas.page.html',
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonRefresher,
    IonRefresherContent,
    IonSpinner,
    TarjetaQuedadaComponent,
  ],
})
export class QuedadasPage implements ViewWillEnter {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisosService);
  private readonly acciones = inject(AccionesQuedadaService);

  readonly datos = signal<MisQuedadas | null>(null);
  readonly seccion = signal<Seccion>('pendientes');
  readonly lista = computed(() => this.datos()?.[this.seccion()] ?? []);

  readonly vacios: Record<Seccion, string> = {
    pendientes: 'No tienes nada pendiente de responder.',
    proximas: 'No tienes quedadas próximas. Entra en un grupo y propón una en un hueco.',
    pasadas: 'Aquí verás las quedadas de los últimos 3 meses.',
  };

  async ionViewWillEnter() {
    await this.cargar();
    // Si no hay nada pendiente, mejor enseñar las próximas
    if (this.datos()?.pendientes.length === 0 && this.seccion() === 'pendientes') {
      this.seccion.set('proximas');
    }
  }

  async cargar(evento?: RefresherCustomEvent) {
    try {
      this.datos.set(await this.api.misQuedadas());
    } catch (error) {
      await this.avisos.error(error);
    } finally {
      await evento?.target.complete();
    }
  }

  async responder(quedada: Quedada, valor: ValorRespuesta) {
    if (await this.acciones.responder(quedada, valor)) await this.cargar();
  }

  async cancelar(quedada: Quedada) {
    if (await this.acciones.cancelar(quedada)) await this.cargar();
  }
}
