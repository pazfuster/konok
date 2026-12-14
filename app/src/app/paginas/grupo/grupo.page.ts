import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { ViewWillEnter } from '@ionic/angular';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonChip,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { copyOutline, personAddOutline, shareSocialOutline } from 'ionicons/icons';

import { ProponerModalComponent } from '../../componentes/proponer-modal/proponer-modal.component';
import { TarjetaQuedadaComponent } from '../../componentes/tarjeta-quedada/tarjeta-quedada.component';
import { AccionesQuedadaService } from '../../core/acciones-quedada.service';
import { ApiService } from '../../core/api.service';
import { AvisosService } from '../../core/avisos.service';
import { diaDeInstante, fechaCorta, horaTexto, hoyEnMadrid, rangoSemana } from '../../core/formato';
import type {
  DiaConHuecos,
  GrupoDetalle,
  Huecos,
  Invitacion,
  NuevaQuedada,
  Quedada,
  ValorRespuesta,
} from '../../core/modelos';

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
    IonSegment,
    IonSegmentButton,
    IonChip,
    IonLabel,
    IonList,
    IonItem,
    IonSpinner,
    TarjetaQuedadaComponent,
  ],
})
export class GrupoPage implements ViewWillEnter {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisosService);
  private readonly acciones = inject(AccionesQuedadaService);
  private readonly modales = inject(ModalController);
  private readonly router = inject(Router);

  readonly id = input.required<string>(); // el :id de la URL

  readonly horaTexto = horaTexto;
  readonly fechaCorta = fechaCorta;
  readonly rangoSemana = rangoSemana;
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

  // Los días de la semana elegida, sin los que ya han pasado
  readonly dias = computed<DiaConHuecos[]>(() => {
    const semana = this.huecos()?.semanas[this.semana()];
    const hoy = hoyEnMadrid();
    return semana ? semana.dias.filter((d) => d.fecha >= hoy) : [];
  });

  constructor() {
    addIcons({ personAddOutline, shareSocialOutline, copyOutline });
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

  async cargarHuecos() {
    this.huecos.set(await this.api.huecos(this.id(), this.duracionMinima()));
  }

  async cargarQuedadas() {
    this.quedadas.set(await this.api.quedadasDelGrupo(this.id()));
  }

  async cargarInvitaciones() {
    this.invitaciones.set(await this.api.invitaciones(this.id()));
  }

  async cambiarDuracion(minutos: number) {
    this.duracionMinima.set(minutos);
    try {
      await this.cargarHuecos();
    } catch (error) {
      await this.avisos.error(error);
    }
  }

  // ---------- Quedadas ----------

  async proponer(dia: DiaConHuecos, hueco: { inicio: number; fin: number }) {
    const modal = await this.modales.create({
      component: ProponerModalComponent,
      componentProps: { fecha: dia.fecha, hueco },
    });
    await modal.present();
    const { data } = await modal.onWillDismiss<NuevaQuedada>();
    if (!data) return;
    try {
      await this.api.proponerQuedada(this.id(), data);
      await this.avisos.exito('Quedada propuesta. Ahora el resto puede responder.');
      await Promise.all([this.cargarHuecos(), this.cargarQuedadas()]);
    } catch (error) {
      await this.avisos.error(error);
    }
  }

  async responder(quedada: Quedada, valor: ValorRespuesta) {
    if (await this.acciones.responder(quedada, valor)) {
      await Promise.all([this.cargarHuecos(), this.cargarQuedadas()]);
    }
  }

  async cancelar(quedada: Quedada) {
    if (await this.acciones.cancelar(quedada)) {
      await Promise.all([this.cargarHuecos(), this.cargarQuedadas()]);
    }
  }

  // ---------- Invitaciones (solo la creadora) ----------

  async invitar() {
    try {
      const invitacion = await this.api.crearInvitacion(this.id());
      await this.cargarInvitaciones();
      await this.compartir(invitacion);
    } catch (error) {
      await this.avisos.error(error);
    }
  }

  // En el móvil abre el menú de compartir; si no hay, copia el enlace
  async compartir(invitacion: Invitacion) {
    const texto = `Únete a «${this.grupo()?.nombre}» en KONOK para ver cuándo podemos quedar:`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'KONOK', text: texto, url: invitacion.enlace });
        return;
      } catch {
        // Si cierra el menú sin compartir, no pasa nada
        return;
      }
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
    const seguro = grupo.soyCreadora
      ? await this.avisos.confirmar('Borrar grupo', 'Se borrará para todo el mundo, con sus quedadas.', 'Borrar')
      : await this.avisos.confirmar(
          'Salir del grupo',
          'Se borrarán tus respuestas y tus quedadas en este grupo.',
          'Salir',
        );
    if (!seguro) return;
    try {
      await (grupo.soyCreadora ? this.api.borrarGrupo(grupo.id) : this.api.salirDelGrupo(grupo.id));
      await this.router.navigateByUrl('/inicio', { replaceUrl: true });
    } catch (error) {
      await this.avisos.error(error);
    }
  }
}
