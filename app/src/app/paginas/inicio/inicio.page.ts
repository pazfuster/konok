import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { RefresherCustomEvent, ViewWillEnter } from '@ionic/angular';
import {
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
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add, settingsOutline } from 'ionicons/icons';

import { NuevoGrupoModalComponent } from '../../componentes/nuevo-grupo-modal/nuevo-grupo-modal.component';
import { ApiService } from '../../core/api.service';
import { AvisosService } from '../../core/avisos.service';
import { diaDeInstante } from '../../core/formato';
import type { Grupo, NuevoGrupo } from '../../core/modelos';

@Component({
  selector: 'app-inicio',
  templateUrl: 'inicio.page.html',
  styleUrls: ['inicio.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonSpinner,
    RouterLink,
  ],
})
export class InicioPage implements ViewWillEnter {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisosService);
  private readonly modales = inject(ModalController);
  private readonly router = inject(Router);

  readonly grupos = signal<Grupo[] | null>(null); // null = cargando
  readonly diaDeInstante = diaDeInstante;

  constructor() {
    addIcons({ add, settingsOutline });
  }

  // Cada vez que se entra en la pantalla, por si algo ha cambiado
  ionViewWillEnter() {
    void this.cargar();
  }

  async cargar(evento?: RefresherCustomEvent) {
    try {
      this.grupos.set(await this.api.grupos());
    } catch (error) {
      await this.avisos.error(error);
    } finally {
      await evento?.target.complete(); // termina el "tirar para recargar"
    }
  }

  async crearGrupo() {
    const modal = await this.modales.create({ component: NuevoGrupoModalComponent });
    await modal.present();
    const { data } = await modal.onWillDismiss<NuevoGrupo>();
    if (!data) return;
    try {
      const grupo = await this.api.crearGrupo(data);
      await this.router.navigateByUrl(`/inicio/grupos/${grupo.id}`);
    } catch (error) {
      await this.avisos.error(error);
    }
  }
}
