import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { ViewWillEnter } from '@ionic/angular';
import { IonButton, IonContent, IonSpinner } from '@ionic/angular';

import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AvisosService } from '../../core/avisos.service';
import { guardarInvitacionPendiente } from '../../core/invitacion-pendiente';
import type { VistaInvitacion } from '../../core/modelos';

// Pantalla a la que lleva un enlace de invitación: /unirse/:codigo
@Component({
  selector: 'app-unirse',
  templateUrl: 'unirse.page.html',
  styleUrls: ['../entrar/entrar.page.scss'],
  imports: [IonContent, IonButton, IonSpinner],
})
export class UnirsePage implements ViewWillEnter {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);

  readonly codigo = input.required<string>(); // de la URL

  readonly vista = signal<VistaInvitacion | null>(null);
  readonly problema = signal<string | null>(null);
  readonly uniendo = signal(false);

  async ionViewWillEnter() {
    // Sin sesión: guardamos el código y vamos a entrar con Google
    if (!(await this.auth.cargar())) {
      guardarInvitacionPendiente(this.codigo());
      await this.router.navigateByUrl('/entrar', { replaceUrl: true });
      return;
    }
    try {
      this.vista.set(await this.api.verInvitacion(this.codigo()));
    } catch {
      this.problema.set('Este enlace no es válido o ha caducado. Pide uno nuevo a quien te invitó.');
    }
  }

  async unirme() {
    this.uniendo.set(true);
    try {
      const { grupoId } = await this.api.unirse(this.codigo());
      await this.router.navigateByUrl(`/inicio/grupos/${grupoId}`, { replaceUrl: true });
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 409) {
        this.problema.set('El grupo está completo.');
      } else {
        await this.avisos.error(error);
      }
    } finally {
      this.uniendo.set(false);
    }
  }

  irAInicio() {
    void this.router.navigateByUrl('/inicio', { replaceUrl: true });
  }
}
