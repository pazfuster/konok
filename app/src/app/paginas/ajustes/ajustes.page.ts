import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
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
import { AvisosService } from '../../core/avisos.service';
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
    RouterLink,
  ],
})
export class AjustesPage {
  protected readonly auth = inject(AuthService);
  protected readonly tema = inject(TemaService);

  private readonly avisos = inject(AvisosService);

  salir() {
    void this.auth.salir();
  }

  async borrarCuenta() {
    const seguro = await this.avisos.confirmar(
      '¿Borrar tu cuenta?',
      'Se borrarán para siempre tu horario, tus respuestas, tus quedadas y los grupos que has creado (también para el resto de personas). No se puede deshacer.',
      'Borrar todo',
    );
    if (!seguro) return;
    try {
      await this.auth.borrarCuenta();
      await this.avisos.exito('Tu cuenta y tus datos se han borrado');
    } catch (error) {
      await this.avisos.error(error);
    }
  }
}
