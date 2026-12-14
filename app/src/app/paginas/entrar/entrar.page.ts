import { Component, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { ViewWillEnter } from '@ionic/angular';
import { IonButton, IonContent, IonIcon, IonText } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { logoGoogle } from 'ionicons/icons';

import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-entrar',
  templateUrl: 'entrar.page.html',
  styleUrls: ['entrar.page.scss'],
  imports: [IonContent, IonButton, IonIcon, IonText, RouterLink],
})
export class EntrarPage implements ViewWillEnter {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  // ?error=google en la URL: la API nos devuelve aquí si algo falla
  readonly error = input<string>();

  constructor() {
    addIcons({ logoGoogle });
  }

  // Si ya tiene sesión, no hace falta entrar otra vez
  async ionViewWillEnter() {
    if (!this.error() && (await this.auth.cargar())) {
      await this.router.navigateByUrl('/inicio', { replaceUrl: true });
    }
  }

  entrar() {
    this.auth.entrar();
  }
}
