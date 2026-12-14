import { Component, inject } from '@angular/core';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/angular';

import { AuthService } from '../../core/auth.service';
import { TemaService } from '../../core/tema.service';

@Component({
  selector: 'app-ajustes',
  templateUrl: 'ajustes.page.html',
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonToggle,
  ],
})
export class AjustesPage {
  protected readonly auth = inject(AuthService);
  protected readonly tema = inject(TemaService);

  salir() {
    void this.auth.salir();
  }
}
