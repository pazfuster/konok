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
  IonModal,
  IonSpinner,
  IonTitle,
  IonToolbar,
  AlertController,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { chevronBack, chevronForward, ellipsisHorizontal, personAddOutline, shareSocialOutline } from 'ionicons/icons';

import { EnlaceListoModalComponent } from '../../componentes/enlace-listo-modal/enlace-listo-modal.component';
import { FilaQuedadaComponent } from '../../componentes/fila-quedada/fila-quedada.component';
import { ProponerModalComponent } from '../../componentes/proponer-modal/proponer-modal.component';
import { ApiService } from '../../core/api.service';
import { AvisosService } from '../../core/avisos.service';
import {
  diaDeInstante,
  diasEntre,
  duracionTexto,
  horaTexto,
  numeroDeDia,
  pasadoHasta,
  rangoSemana,
  textoInvitacion,
} from '../../core/formato';
import type {
  DuracionVinculo,
  Grupo,
  GrupoDetalle,
  Hueco,
  Huecos,
  Invitacion,
  NuevaQuedada,
  Quedada,
} from '../../core/modelos';
import { PALETA } from '../../core/paleta';

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const HORAS = Array.from({ length: 8 }, (_, i) => 480 + i * 120); // 8:00, 10:00 ... 22:00

// Un rectángulo dentro de la cuadrícula
interface Bloque {
  clase: 'hueco' | 'corto' | 'falta-una' | 'quedada' | 'pasado';
  dia: number; // 0 = lunes
  inicio: number;
  fin: number;
  texto: string;
  hueco?: Hueco;
  quedada?: Quedada;
}

@Component({
  selector: 'app-grupo',
  templateUrl: 'grupo.page.html',
  styleUrls: ['grupo.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonContent,
    IonModal,
    IonSpinner,
    FilaQuedadaComponent,
  ],
})
export class GrupoPage implements ViewWillEnter {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisosService);
  private readonly modales = inject(ModalController);
  private readonly alertas = inject(AlertController);
  readonly paleta = PALETA;
  private readonly router = inject(Router);

  readonly id = input.required<string>(); // el :id de la URL

  readonly dias = DIAS;
  readonly horas = HORAS;
  readonly horaTexto = horaTexto;
  readonly diaDeInstante = diaDeInstante;
  readonly duraciones = [
    { valor: 30, texto: '30 min' },
    { valor: 60, texto: '1 h' },
    { valor: 120, texto: '2 h' },
    { valor: 180, texto: '3 h' },
  ];

  readonly grupo = signal<GrupoDetalle | null>(null);
  readonly huecos = signal<Huecos | null>(null);
  readonly quedadas = signal<Quedada[]>([]);
  readonly invitaciones = signal<Invitacion[]>([]);
  readonly semana = signal(0); // 0 = esta semana ... 3
  readonly duracionMinima = signal(60);
  readonly infoAbierta = signal(false); // la hoja con miembros e invitaciones

  readonly lunes = computed(() => this.huecos()?.semanas[this.semana()]?.inicio ?? null);

  readonly tituloSemana = computed(
    () => ['Esta semana', 'La semana que viene', 'Dentro de 2 semanas', 'Dentro de 3 semanas'][this.semana()],
  );
  readonly rangoSemana = computed(() => (this.lunes() ? rangoSemana(this.lunes()!) : ''));
  readonly numerosDeDia = computed(() => this.huecos()?.semanas[this.semana()]?.dias.map((d) => numeroDeDia(d.fecha)));

  // Todo lo que se pinta en la cuadrícula de la semana elegida
  readonly bloques = computed<Bloque[]>(() => {
    const semana = this.huecos()?.semanas[this.semana()];
    const lunes = this.lunes();
    if (!semana || !lunes) return [];
    const minimo = this.duracionMinima();
    const bloques: Bloque[] = [];

    semana.dias.forEach((d, dia) => {
      // Lo que ya ha pasado va en gris liso, para no confundirlo con "ocupada"
      const pasado = pasadoHasta(d.fecha);
      if (pasado > 480) {
        bloques.push({ clase: 'pasado', dia, inicio: 480, fin: pasado, texto: '' });
      }
      for (const h of d.huecos) {
        const largo = h.fin - h.inicio;
        const vale = largo >= minimo; // los cortos se ven apagados
        bloques.push({
          clase: vale ? 'hueco' : 'corto',
          dia,
          inicio: h.inicio,
          fin: h.fin,
          texto: vale && largo >= 60 ? '✓ ' + duracionTexto(largo) : '',
          hueco: vale ? h : undefined,
        });
      }
      for (const h of d.faltaUna) {
        bloques.push({
          clase: 'falta-una',
          dia,
          inicio: h.inicio,
          fin: h.fin,
          texto: h.fin - h.inicio >= 90 ? 'falta 1' : '',
        });
      }
    });

    for (const q of this.quedadas()) {
      const dia = diasEntre(lunes, q.fecha);
      if (dia < 0 || dia > 6) continue;
      const fin = q.minutoInicio + q.duracionMinutos;
      bloques.push({
        clase: 'quedada',
        dia,
        inicio: q.minutoInicio,
        fin,
        texto: '☕', // en columnas estrechas no cabe la palabra
        quedada: q,
      });
    }
    return bloques;
  });

  // ¿Hay horas pasadas a la vista? (solo en la semana actual)
  readonly hayPasado = computed(() => this.bloques().some((b) => b.clase === 'pasado'));

  // Cuántos huecos valen con el filtro elegido
  readonly cuantosHuecos = computed(() => this.bloques().filter((b) => b.clase === 'hueco').length);

  constructor() {
    addIcons({ personAddOutline, shareSocialOutline, chevronBack, chevronForward, ellipsisHorizontal });
  }

  async ionViewWillEnter() {
    try {
      const grupo = await this.api.grupo(this.id());
      this.grupo.set(grupo);
      await Promise.all([
        this.cargarHuecos(),
        this.cargarQuedadas(),
        grupo.soyCreadora ? this.cargarInvitaciones() : null,
      ]);
    } catch (error) {
      // 404: no es miembro o el grupo ha caducado
      await this.avisos.error(error);
      await this.router.navigateByUrl('/inicio', { replaceUrl: true });
    }
  }

  // Pedimos siempre desde 30 min y filtramos aquí: así cambiar el filtro
  // es instantáneo y se ven apagados los huecos más cortos
  async cargarHuecos() {
    this.huecos.set(await this.api.huecos(this.id(), 30));
  }

  async cargarQuedadas() {
    this.quedadas.set(await this.api.quedadasDelGrupo(this.id()));
  }

  async cargarInvitaciones() {
    this.invitaciones.set(await this.api.invitaciones(this.id()));
  }

  cambiarSemana(paso: number) {
    this.semana.update((s) => Math.min(3, Math.max(0, s + paso)));
  }

  // Coloca un bloque en la cuadrícula: columna del día y filas de media hora
  filaDe(b: Bloque) {
    return `${(b.inicio - 480) / 30 + 2} / ${(b.fin - 480) / 30 + 2}`;
  }

  async tocar(b: Bloque) {
    if (b.quedada) {
      await this.router.navigate(['/quedadas', b.quedada.id]);
    } else if (b.hueco) {
      await this.proponer(this.huecos()!.semanas[this.semana()].dias[b.dia].fecha, b.hueco);
    }
  }

  // ---------- Quedadas ----------

  async proponer(fecha: string, hueco: Hueco) {
    const modal = await this.modales.create({ component: ProponerModalComponent, componentProps: { fecha, hueco } });
    await modal.present();
    const { data } = await modal.onWillDismiss<NuevaQuedada>();
    if (!data) return;
    try {
      const quedada = await this.api.proponerQuedada(this.id(), data);
      await this.avisos.exito('Quedada propuesta. Ahora el resto puede responder.');
      await this.router.navigate(['/quedadas', quedada.id]);
    } catch (error) {
      await this.avisos.error(error);
    }
  }

  // ---------- Invitaciones (solo la creadora) ----------

  async invitar() {
    try {
      const invitacion = await this.api.crearInvitacion(this.id());
      await this.cargarInvitaciones();
      const ventana = await this.modales.create({
        component: EnlaceListoModalComponent,
        componentProps: {
          enlace: invitacion.enlace,
          nombreGrupo: this.grupo()?.nombre,
          maxPersonas: this.grupo()?.maxPersonas,
        },
      });
      await ventana.present();
    } catch (error) {
      await this.avisos.error(error);
    }
  }

  // En el móvil abre el menú de compartir; si no hay, copia el enlace
  async compartir(invitacion: Invitacion) {
    const texto = textoInvitacion(this.grupo()?.nombre ?? '', this.grupo()?.maxPersonas ?? 0);
    if (navigator.share) {
      try {
        await navigator.share({ title: 'KONOK', text: texto, url: invitacion.enlace });
      } catch {
        // Si cierra el menú sin compartir, no pasa nada
      }
      return;
    }
    await navigator.clipboard.writeText(invitacion.enlace);
    await this.avisos.exito('Enlace copiado. Pégalo en un mensaje.');
  }

  async anular(invitacion: Invitacion) {
    try {
      await this.api.anularInvitacion(this.id(), invitacion.id);
      await this.cargarInvitaciones();
      await this.avisos.exito('Enlace anulado: ya no sirve para entrar');
    } catch (error) {
      await this.avisos.error(error);
    }
  }

  // ---------- Salir o borrar ----------

  async salirOBorrar() {
    const grupo = this.grupo();
    if (!grupo) return;
    const consecuencia = grupo.soyCreadora
      ? `Se borrará para ${grupo.esPersona ? 'las dos' : 'todo el mundo'}, con sus quedadas.`
      : 'Se borrarán tus respuestas y tus quedadas.';
    const seguro = await this.avisos.confirmar(
      this.textoSalir(grupo),
      consecuencia,
      grupo.soyCreadora ? 'Borrar' : 'Salir',
    );
    if (!seguro) return;
    try {
      await (grupo.soyCreadora ? this.api.borrarGrupo(grupo.id) : this.api.salirDelGrupo(grupo.id));
      this.infoAbierta.set(false);
      await this.router.navigateByUrl('/inicio', { replaceUrl: true });
    } catch (error) {
      await this.avisos.error(error);
    }
  }

  // El botón de salir y el título de su confirmación
  textoSalir(g: Grupo) {
    if (g.esPersona) return g.soyCreadora ? 'Borrar vínculo' : 'Salir del vínculo';
    return g.soyCreadora ? 'Borrar grupo' : 'Salir del grupo';
  }

  // ---------- Mi color y renovar ----------

  // Solo cambia cómo veo yo el grupo (en Inicio, en la cuadrícula y en mis quedadas)
  async cambiarMiColor(color: string) {
    try {
      this.grupo.set(await this.api.cambiarMiColor(this.id(), color));
    } catch (error) {
      await this.avisos.error(error);
    }
  }

  // La creadora elige cuánto más dura, contando desde hoy
  async renovar() {
    const alerta = await this.alertas.create({
      header: this.grupo()?.esPersona ? 'Renovar' : 'Renovar grupo',
      message: 'Elige cuánto durará a partir de hoy. Se mantienen las personas y las quedadas.',
      inputs: [
        { type: 'radio', label: '1 mes', value: '1m' },
        { type: 'radio', label: '3 meses', value: '3m' },
        { type: 'radio', label: '6 meses', value: '6m' },
        { type: 'radio', label: '1 año', value: '1a', checked: true },
      ],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Renovar', role: 'confirm' },
      ],
    });
    await alerta.present();
    const { role, data } = await alerta.onWillDismiss<{ values: DuracionVinculo }>();
    if (role !== 'confirm' || !data) return;
    try {
      this.grupo.set(await this.api.renovarGrupo(this.id(), data.values));
      await this.avisos.exito(this.grupo()?.esPersona ? 'Renovado' : 'Grupo renovado');
    } catch (error) {
      await this.avisos.error(error);
    }
  }

  creadora() {
    return this.grupo()?.miembros.find((m) => m.esCreadora)?.nombre ?? '';
  }
}
