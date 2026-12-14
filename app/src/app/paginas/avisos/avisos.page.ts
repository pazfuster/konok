import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { RefresherCustomEvent, ViewWillEnter } from '@ionic/angular';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { chevronForward } from 'ionicons/icons';

import { ApiService } from '../../core/api.service';
import { AvisosService } from '../../core/avisos.service';
import { ContadoresService } from '../../core/contadores.service';
import { haceCuanto } from '../../core/formato';
import type { Aviso } from '../../core/modelos';

// La campana: lo que ha pasado en tus grupos y quedadas
@Component({
  selector: 'app-avisos',
  templateUrl: 'avisos.page.html',
  styleUrls: ['avisos.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonSpinner,
    RouterLink,
  ],
})
export class AvisosPage implements ViewWillEnter {
  private readonly api = inject(ApiService);
  private readonly mensajes = inject(AvisosService); // los toasts
  private readonly contadores = inject(ContadoresService);
  private readonly router = inject(Router);

  readonly avisos = signal<Aviso[] | null>(null);
  readonly haySinLeer = computed(() => (this.avisos() ?? []).some((a) => !a.leido));
  readonly haceCuanto = haceCuanto;

  constructor() {
    addIcons({ chevronForward });
  }

  async ionViewWillEnter() {
    await this.cargar();
  }

  async cargar(evento?: RefresherCustomEvent) {
    try {
      const avisos = await this.api.avisos();
      this.avisos.set(avisos);
      this.contadores.avisosSinLeer.set(avisos.filter((a) => !a.leido).length);
    } catch (error) {
      await this.mensajes.error(error);
    } finally {
      await evento?.target.complete();
    }
  }

  // Al tocar un aviso: se marca como leído y se abre su pantalla
  async abrir(aviso: Aviso) {
    if (!aviso.leido) {
      try {
        await this.api.marcarAvisoLeido(aviso.id);
        this.avisos.update((lista) => lista!.map((a) => (a.id === aviso.id ? { ...a, leido: true } : a)));
        this.contadores.avisosSinLeer.update((n) => Math.max(0, n - 1));
      } catch {
        // si falla, se abre igualmente
      }
    }
    if (aviso.enlace) await this.router.navigateByUrl(aviso.enlace);
  }

  async marcarTodos() {
    try {
      await this.api.marcarAvisosLeidos();
      this.avisos.update((lista) => lista!.map((a) => ({ ...a, leido: true })));
      this.contadores.avisosSinLeer.set(0);
    } catch (error) {
      await this.mensajes.error(error);
    }
  }
}
