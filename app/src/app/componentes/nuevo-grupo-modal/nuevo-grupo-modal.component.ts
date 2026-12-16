import { Component, computed, inject, signal } from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonList,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';

import type { DuracionVinculo, NuevoGrupo } from '../../core/modelos';
import { PALETA } from '../../core/paleta';

// Ventana para crear un grupo o un vínculo con una sola persona. Devuelve los datos (o nada si cancela).
@Component({
  selector: 'app-nuevo-grupo-modal',
  templateUrl: 'nuevo-grupo-modal.component.html',
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonList,
    IonItem,
    IonInput,
    IonSegment,
    IonSegmentButton,
  ],
})
export class NuevoGrupoModalComponent {
  // "modal" es un nombre reservado por Ionic, por eso "ventana"
  private readonly ventana = inject(ModalController);

  readonly paleta = PALETA;
  readonly duraciones: { valor: DuracionVinculo; texto: string }[] = [
    { valor: '1s', texto: '1 sem' },
    { valor: '1m', texto: '1 mes' },
    { valor: '3m', texto: '3 m' },
    { valor: '6m', texto: '6 m' },
    { valor: '1a', texto: '1 año' },
  ];

  readonly tipo = signal<'persona' | 'grupo'>('persona');
  readonly nombre = signal('');
  readonly duracion = signal<DuracionVinculo>('1m');
  readonly maxPersonas = signal(6); // solo para los grupos
  readonly color = signal(PALETA[Math.floor(Math.random() * PALETA.length)]);

  readonly valido = computed(() => {
    if (!this.nombre().trim()) return false;
    const n = this.maxPersonas();
    return this.tipo() === 'persona' || (Number.isInteger(n) && n >= 3 && n <= 30);
  });

  cancelar() {
    void this.ventana.dismiss();
  }

  crear() {
    if (!this.valido()) return;
    const datos: NuevoGrupo = {
      nombre: this.nombre().trim(),
      duracion: this.duracion(),
      // Un vínculo con una persona es un grupo de 2
      maxPersonas: this.tipo() === 'persona' ? 2 : this.maxPersonas(),
      color: this.color(),
    };
    void this.ventana.dismiss(datos);
  }
}
