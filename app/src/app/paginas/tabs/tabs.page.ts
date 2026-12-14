import { Component, inject } from '@angular/core';
import { IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cafeOutline, calendarClearOutline, homeOutline } from 'ionicons/icons';

import { ContadoresService } from '../../core/contadores.service';

// Las tres pestañas de abajo: Inicio · Mi horario · Quedadas
@Component({
  selector: 'app-tabs',
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="inicio" href="/inicio">
          <ion-icon aria-hidden="true" name="home-outline" />
          <ion-label>Inicio</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="mi-horario" href="/mi-horario">
          <ion-icon aria-hidden="true" name="calendar-clear-outline" />
          <ion-label>Mi horario</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="quedadas" href="/quedadas">
          <ion-icon aria-hidden="true" name="cafe-outline" />
          <ion-label>Quedadas</ion-label>
          @if (contadores.sinResponder() > 0) {
            <!-- Punto coral: hay quedadas sin responder -->
            <span class="punto" aria-hidden="true"></span>
            <span class="solo-lector">, tienes quedadas sin responder</span>
          }
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
  styles: `
    .punto {
      position: absolute;
      top: 6px;
      right: calc(50% - 18px);
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: var(--konok-coral);
    }
  `,
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
})
export class TabsPage {
  protected readonly contadores = inject(ContadoresService);

  constructor() {
    void this.contadores.actualizar(); // al abrir la app
    // Ionicons: solo se incluyen en la app los iconos que registramos
    addIcons({ homeOutline, calendarClearOutline, cafeOutline });
  }
}
