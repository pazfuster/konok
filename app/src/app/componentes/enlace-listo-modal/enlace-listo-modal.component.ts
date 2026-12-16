import { Component, inject, Input } from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { copyOutline, shareSocialOutline } from 'ionicons/icons';

import { AvisosService } from '../../core/avisos.service';
import { textoInvitacion } from '../../core/formato';

// Se abre al crear un enlace de invitación: para copiarlo o compartirlo
@Component({
  selector: 'app-enlace-listo-modal',
  templateUrl: 'enlace-listo-modal.component.html',
  styleUrls: ['enlace-listo-modal.component.scss'],
  imports: [IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent],
})
export class EnlaceListoModalComponent {
  private readonly ventana = inject(ModalController);
  private readonly avisos = inject(AvisosService);

  // Los pasa quien abre la ventana (componentProps)
  @Input() enlace = '';
  @Input() nombreGrupo = '';
  @Input() maxPersonas = 0;

  // El menú de compartir del móvil solo existe en algunos navegadores
  readonly puedeCompartir = typeof navigator.share === 'function';

  constructor() {
    addIcons({ copyOutline, shareSocialOutline });
  }

  async copiar() {
    try {
      await navigator.clipboard.writeText(this.enlace);
      await this.avisos.exito('Enlace copiado. Pégalo en un mensaje.');
    } catch {
      await this.avisos.exito('No se ha podido copiar: mantén pulsado el enlace');
    }
  }

  async compartir() {
    try {
      await navigator.share({
        title: 'KONOK',
        text: textoInvitacion(this.nombreGrupo, this.maxPersonas),
        url: this.enlace,
      });
    } catch {
      // Si cierra el menú sin compartir, no pasa nada
    }
  }

  cerrar() {
    void this.ventana.dismiss();
  }
}
