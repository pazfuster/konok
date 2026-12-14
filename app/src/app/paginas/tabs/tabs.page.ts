import { Component } from '@angular/core';
import { IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cafeOutline, calendarClearOutline, homeOutline } from 'ionicons/icons';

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
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
})
export class TabsPage {
  constructor() {
    // Ionicons: solo se incluyen en la app los iconos que registramos
    addIcons({ homeOutline, calendarClearOutline, cafeOutline });
  }
}
