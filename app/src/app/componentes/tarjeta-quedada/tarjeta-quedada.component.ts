import { Component, computed, input, output } from '@angular/core';
import { IonBadge, IonButton, IonCard, IonCardContent } from '@ionic/angular';

import { fechaLarga, horaTexto } from '../../core/formato';
import type { Quedada, ValorRespuesta } from '../../core/modelos';

// Una quedada, con sus botones. No llama a la API: avisa a la página
// con outputs (responder, cancelar) y la página decide qué hacer.
@Component({
  selector: 'app-tarjeta-quedada',
  templateUrl: 'tarjeta-quedada.component.html',
  styleUrls: ['tarjeta-quedada.component.scss'],
  imports: [IonCard, IonCardContent, IonButton, IonBadge],
})
export class TarjetaQuedadaComponent {
  readonly quedada = input.required<Quedada>();
  readonly mostrarGrupo = input(true);
  readonly editable = input(true); // en las pasadas no hay botones

  readonly responder = output<ValorRespuesta>();
  readonly cancelar = output<void>();

  readonly cuando = computed(() => {
    const q = this.quedada();
    return `${fechaLarga(q.fecha)} · ${horaTexto(q.minutoInicio)}–${horaTexto(q.minutoInicio + q.duracionMinutos)}`;
  });
}
