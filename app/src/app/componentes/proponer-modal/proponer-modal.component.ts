import type { OnInit } from '@angular/core';
import { Component, computed, inject, Input, signal } from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonList,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';

import { duracionTexto, fechaLarga, horaTexto } from '../../core/formato';
import type { Hueco, NuevaQuedada } from '../../core/modelos';

// Ventana para proponer una quedada dentro de un hueco
@Component({
  selector: 'app-proponer-modal',
  templateUrl: 'proponer-modal.component.html',
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonList,
    IonItem,
    IonSelect,
    IonSelectOption,
    IonInput,
  ],
})
export class ProponerModalComponent implements OnInit {
  // "modal" es un nombre reservado por Ionic, por eso "ventana"
  private readonly ventana = inject(ModalController);

  @Input({ required: true }) fecha!: string;
  @Input({ required: true }) hueco!: Hueco;

  readonly horaTexto = horaTexto;
  readonly duracionTexto = duracionTexto;
  readonly fechaLarga = fechaLarga;

  readonly inicio = signal(0);
  readonly duracion = signal(60);
  readonly lugar = signal('');

  // Las horas de inicio posibles: cada media hora dentro del hueco
  readonly inicios = signal<number[]>([]);
  // Las duraciones posibles desde la hora elegida hasta el final del hueco
  readonly duraciones = computed(() => {
    const lista: number[] = [];
    for (let d = 30; this.inicio() + d <= this.hueco.fin; d += 30) lista.push(d);
    return lista;
  });

  ngOnInit() {
    const inicios: number[] = [];
    for (let m = this.hueco.inicio; m < this.hueco.fin; m += 30) inicios.push(m);
    this.inicios.set(inicios);
    this.inicio.set(this.hueco.inicio);
    this.duracion.set(Math.min(60, this.hueco.fin - this.hueco.inicio));
  }

  cambiarInicio(minuto: number) {
    this.inicio.set(minuto);
    // Si la duración ya no cabe, la recortamos
    const maxima = this.hueco.fin - minuto;
    if (this.duracion() > maxima) this.duracion.set(maxima);
  }

  cancelar() {
    void this.ventana.dismiss();
  }

  proponer() {
    const lugar = this.lugar().trim();
    const datos: NuevaQuedada = {
      fecha: this.fecha,
      minutoInicio: this.inicio(),
      duracionMinutos: this.duracion(),
      ...(lugar ? { lugar } : {}),
    };
    void this.ventana.dismiss(datos);
  }
}
