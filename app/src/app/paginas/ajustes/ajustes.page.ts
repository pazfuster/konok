import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/angular';

import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AvisosService } from '../../core/avisos.service';
import type { PreferenciasAvisos } from '../../core/modelos';
import { TemaService } from '../../core/tema.service';

// Los interruptores de "Avisos en la app"
const TIPOS_DE_AVISO: { clave: keyof PreferenciasAvisos; texto: string }[] = [
  { clave: 'propuestas', texto: 'Te proponen o cancelan una quedada' },
  { clave: 'noPuede', texto: 'Alguien no puede ir a tu quedada' },
  { clave: 'nuevaMiembro', texto: 'Alguien entra en tu grupo' },
  { clave: 'caducidad', texto: 'Un grupo va a caducar' },
  { clave: 'revisar', texto: 'Recordatorio de revisar tu horario' },
];

@Component({
  selector: 'app-ajustes',
  templateUrl: 'ajustes.page.html',
  styleUrls: ['ajustes.page.scss'],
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
    IonListHeader,
    IonToggle,
    RouterLink,
  ],
})
export class AjustesPage {
  protected readonly auth = inject(AuthService);
  protected readonly tema = inject(TemaService);

  private readonly avisos = inject(AvisosService);
  private readonly api = inject(ApiService);

  readonly tiposDeAviso = TIPOS_DE_AVISO;
  readonly preferencias = signal<PreferenciasAvisos | null>(null);

  constructor() {
    void this.cargarPreferencias();
  }

  private async cargarPreferencias() {
    try {
      this.preferencias.set(await this.api.preferenciasAvisos());
    } catch (error) {
      await this.avisos.error(error);
    }
  }

  // Se guarda en cuanto se toca el interruptor
  async cambiarAviso(clave: keyof PreferenciasAvisos, activado: boolean) {
    try {
      this.preferencias.set(await this.api.cambiarPreferenciasAvisos({ [clave]: activado }));
    } catch (error) {
      await this.avisos.error(error);
      await this.cargarPreferencias(); // vuelve a como estaba
    }
  }

  async salir() {
    // Una invitada no tiene cuenta: si cierra sesión, no puede volver a entrar
    if (this.auth.usuaria()?.invitada) {
      const seguro = await this.avisos.confirmar(
        'Cerrar sesión',
        'Has entrado sin cuenta: si cierras sesión no podrás volver a entrar con este nombre y perderás tu horario.',
        'Cerrar sesión',
      );
      if (!seguro) return;
    }
    await this.auth.salir();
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
