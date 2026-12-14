import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { AlertController, ToastController } from '@ionic/angular';

// El texto que mostrar cuando falla una llamada a la API
export function mensajeDeError(error: unknown) {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'No hay conexión con KONOK. Inténtalo de nuevo.';
    }
    // La API manda el motivo en "message" (texto o lista de textos)
    const mensaje: unknown = error.error?.message;
    if (Array.isArray(mensaje)) {
      return mensaje.join('. ');
    }
    if (typeof mensaje === 'string' && error.status < 500) {
      return mensaje;
    }
  }
  return 'Algo ha fallado. Inténtalo de nuevo.';
}

// Mensajes cortos abajo (toasts) y preguntas de confirmación
@Injectable({ providedIn: 'root' })
export class AvisosService {
  private readonly toasts = inject(ToastController);
  private readonly alertas = inject(AlertController);

  async exito(mensaje: string) {
    const toast = await this.toasts.create({ message: mensaje, duration: 2000, position: 'top' });
    await toast.present();
  }

  async error(error: unknown) {
    const toast = await this.toasts.create({
      message: mensajeDeError(error),
      duration: 3500,
      position: 'top',
      color: 'secondary',
    });
    await toast.present();
  }

  // Pregunta "¿seguro?" y devuelve true si confirma
  async confirmar(titulo: string, mensaje: string, boton: string) {
    const alerta = await this.alertas.create({
      header: titulo,
      message: mensaje,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: boton, role: 'confirm' },
      ],
    });
    await alerta.present();
    const { role } = await alerta.onDidDismiss();
    return role === 'confirm';
  }
}
