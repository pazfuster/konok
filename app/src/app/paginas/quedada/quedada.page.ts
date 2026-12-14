import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { ViewWillEnter } from '@ionic/angular';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { copyOutline } from 'ionicons/icons';

import { AccionesQuedadaService } from '../../core/acciones-quedada.service';
import { ApiService } from '../../core/api.service';
import { AvisosService } from '../../core/avisos.service';
import { ContadoresService } from '../../core/contadores.service';
import { estadoQuedada } from '../../core/estado-quedada';
import { fechaLarga, horaTexto } from '../../core/formato';
import type { Quedada, ValorRespuesta } from '../../core/modelos';

// El detalle de una quedada: cuándo, dónde, quién va y mi respuesta
@Component({
  selector: 'app-quedada',
  templateUrl: 'quedada.page.html',
  styleUrls: ['quedada.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonContent,
    IonInput,
    IonSpinner,
  ],
})
export class QuedadaPage implements ViewWillEnter {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisosService);
  private readonly acciones = inject(AccionesQuedadaService);
  private readonly router = inject(Router);
  private readonly contadores = inject(ContadoresService);

  readonly id = input.required<string>(); // el :id de la URL
  readonly quedada = signal<Quedada | null>(null);
  readonly ocupada = signal(false); // mientras se guarda una respuesta

  readonly fecha = computed(() => (this.quedada() ? fechaLarga(this.quedada()!.fecha) : ''));
  readonly horas = computed(() => {
    const q = this.quedada();
    return q ? `${horaTexto(q.minutoInicio)} – ${horaTexto(q.minutoInicio + q.duracionMinutos)}` : '';
  });
  readonly estado = computed(() => (this.quedada() ? estadoQuedada(this.quedada()!) : ''));

  // La explicación que sale bajo los botones
  readonly nota = computed(() => {
    const q = this.quedada();
    if (!q) return '';
    if (q.soyProponente) return 'La propusiste tú, así que cuentas como «Voy». Esa hora está bloqueada en tu horario.';
    if (q.miRespuesta === 'voy')
      return 'Bloqueado en tu horario: en tus otros grupos te verán ocupada, sin saber por qué. Puedes cambiarlo hasta que empiece.';
    if (q.miRespuesta === 'no_puedo') return 'Tu horario sigue libre. El grupo solo ve que no puedes, sin motivos.';
    return 'Aún no has respondido. Hasta que digas «Voy», tu horario no se bloquea.';
  });

  constructor() {
    addIcons({ copyOutline });
  }

  async ionViewWillEnter() {
    try {
      this.quedada.set(await this.api.quedada(this.id()));
    } catch (error) {
      await this.avisos.error(error); // 404: cancelada o no es de mis grupos
      await this.router.navigateByUrl('/quedadas', { replaceUrl: true });
    }
  }

  async responder(valor: ValorRespuesta) {
    const q = this.quedada();
    if (!q || this.ocupada()) return;
    this.ocupada.set(true);
    if (await this.acciones.responder(q, valor)) {
      this.quedada.set(await this.api.quedada(q.id));
      void this.contadores.actualizar();
    }
    this.ocupada.set(false);
  }

  // Se guarda al salir del campo (o al pulsar Intro)
  async guardarLugar(valor: string | null | undefined) {
    const q = this.quedada();
    const lugar = (valor ?? '').trim();
    if (!q || lugar === (q.lugar ?? '')) return;
    try {
      this.quedada.set(await this.api.cambiarLugar(q.id, lugar));
      await this.avisos.exito(lugar ? 'Lugar guardado' : 'Lugar quitado');
    } catch (error) {
      await this.avisos.error(error);
    }
  }

  async cancelar() {
    const q = this.quedada();
    if (q && (await this.acciones.cancelar(q))) {
      await this.router.navigateByUrl('/quedadas', { replaceUrl: true });
    }
  }

  // Copia un texto para pegarlo en WhatsApp o donde sea
  async copiar() {
    const q = this.quedada();
    if (!q) return;
    const texto = `${q.grupo.nombre}: ${this.fecha()}, ${this.horas()}${q.lugar ? ' en ' + q.lugar : ''}. ¿Vienes? (KONOK)`;
    try {
      await navigator.clipboard.writeText(texto);
      await this.avisos.exito('Copiado. Pégalo donde quieras.');
    } catch {
      await this.avisos.exito(texto);
    }
  }
}
