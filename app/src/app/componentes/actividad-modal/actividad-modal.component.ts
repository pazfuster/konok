import type { OnInit } from '@angular/core';
import { Component, inject, Input, signal } from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonList,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';

import type { Actividad } from '../../core/modelos';
import { PALETA } from '../../core/paleta';

// Lo que devuelve la ventana al cerrarse
export type ResultadoActividad = { accion: 'guardar'; nombre: string; color: string } | { accion: 'borrar' };

// Ventana para crear o editar una actividad
@Component({
  selector: 'app-actividad-modal',
  templateUrl: 'actividad-modal.component.html',
  imports: [IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonContent, IonList, IonItem, IonInput],
})
export class ActividadModalComponent implements OnInit {
  // "modal" es un nombre reservado por Ionic, por eso "ventana"
  private readonly ventana = inject(ModalController);

  // Si llega una actividad, se edita; si no, se crea una nueva.
  // Los rellena ModalController (componentProps).
  @Input() actividad?: Actividad;
  @Input() nombreInicial = '';

  readonly paleta = PALETA;
  readonly nombre = signal('');
  readonly color = signal(PALETA[0]);

  ngOnInit() {
    this.nombre.set(this.actividad?.nombre ?? this.nombreInicial);
    this.color.set(this.actividad?.color ?? PALETA[Math.floor(Math.random() * PALETA.length)]);
  }

  cancelar() {
    void this.ventana.dismiss();
  }

  guardar() {
    const nombre = this.nombre().trim();
    if (nombre) {
      void this.ventana.dismiss({ accion: 'guardar', nombre, color: this.color() } satisfies ResultadoActividad);
    }
  }

  borrar() {
    void this.ventana.dismiss({ accion: 'borrar' } satisfies ResultadoActividad);
  }
}
