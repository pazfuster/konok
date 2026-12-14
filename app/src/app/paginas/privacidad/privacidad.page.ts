import { Component } from '@angular/core';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular';

// Quién es responsable de los datos y cómo contactar.
// ⚠️ Rellénalo antes de publicar la app (fase 9).
const RESPONSABLE = '[Tu nombre y apellidos]';
const CONTACTO = '[tu-correo-de-contacto]';

// Política de privacidad: qué datos guarda KONOK, para qué y cuánto tiempo.
@Component({
  selector: 'app-privacidad',
  templateUrl: 'privacidad.page.html',
  styleUrls: ['privacidad.page.scss'],
  imports: [IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent],
})
export class PrivacidadPage {
  readonly responsable = RESPONSABLE;
  readonly contacto = CONTACTO;
  readonly actualizada = '14 de diciembre de 2026';
}
