import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { cuantasVan } from '../../core/estado-quedada';
import { diaSemanaCorto, horaTexto, numeroDeDia } from '../../core/formato';
import type { Quedada } from '../../core/modelos';

// Una quedada en una lista: el día a la izquierda, lo importante en medio
// y mi respuesta a la derecha. Al tocarla se abre su detalle.
@Component({
  selector: 'app-fila-quedada',
  templateUrl: 'fila-quedada.component.html',
  styleUrls: ['fila-quedada.component.scss'],
  imports: [RouterLink],
})
export class FilaQuedadaComponent {
  readonly quedada = input.required<Quedada>();
  readonly mostrarGrupo = input(true);
  readonly pasada = input(false);

  readonly dia = computed(() => diaSemanaCorto(this.quedada().fecha));
  readonly numero = computed(() => numeroDeDia(this.quedada().fecha));
  readonly horas = computed(() => {
    const q = this.quedada();
    return `${horaTexto(q.minutoInicio)} – ${horaTexto(q.minutoInicio + q.duracionMinutos)}`;
  });
  readonly van = computed(() => cuantasVan(this.quedada()));

  // La etiqueta de la derecha
  readonly etiqueta = computed(() => {
    const r = this.quedada().miRespuesta;
    if (this.pasada()) return { texto: this.quedada().sale ? 'Salió' : 'No salió', clase: 'gris' };
    if (r === 'voy') return { texto: 'Voy', clase: 'verde' };
    if (r === 'no_puedo') return { texto: 'No puedo', clase: 'gris' };
    return { texto: 'Pendiente', clase: 'pendiente' };
  });
}
