import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { RefresherCustomEvent, ViewWillEnter } from '@ionic/angular';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFab,
  IonHeader,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add, chevronForward, createOutline, notificationsOutline } from 'ionicons/icons';

import { EnlaceListoModalComponent } from '../../componentes/enlace-listo-modal/enlace-listo-modal.component';
import { NuevoGrupoModalComponent } from '../../componentes/nuevo-grupo-modal/nuevo-grupo-modal.component';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AvisosService } from '../../core/avisos.service';
import { ContadoresService } from '../../core/contadores.service';
import { fechaLarga, horaTexto } from '../../core/formato';
import type { Grupo, MisQuedadas, NuevoGrupo, Quedada } from '../../core/modelos';

// Duración de los huecos que se cuentan en cada grupo: 2 horas
const MINUTOS_HUECO = 120;

@Component({
  selector: 'app-inicio',
  templateUrl: 'inicio.page.html',
  styleUrls: ['inicio.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonFab,
    IonRefresher,
    IonRefresherContent,
    IonSpinner,
    RouterLink,
  ],
})
export class InicioPage implements ViewWillEnter {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisosService);
  private readonly modales = inject(ModalController);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  protected readonly contadores = inject(ContadoresService);

  readonly grupos = signal<Grupo[] | null>(null); // null = cargando
  readonly quedadas = signal<MisQuedadas | null>(null);
  readonly horarioVacio = signal(false);
  // Cuántos huecos de 2 h tiene cada grupo esta semana (id -> número)
  readonly huecosPorGrupo = signal<Record<string, number>>({});

  // Solo el primer nombre: "Hola, Paz"
  readonly invitada = computed(() => this.auth.usuaria()?.invitada ?? false);
  readonly nombre = computed(() => this.auth.usuaria()?.nombre.split(' ')[0] ?? '');

  // Las listas de la pantalla, sin las que están vacías
  readonly secciones = computed(() => {
    const todos = this.grupos() ?? [];
    return [
      { titulo: 'Grupos', lista: todos.filter((g) => !g.esPersona) },
      { titulo: 'Personas', lista: todos.filter((g) => g.esPersona) },
    ].filter((s) => s.lista.length > 0);
  });

  // La primera quedada a la que voy (o que he propuesto)
  readonly proxima = computed<Quedada | null>(
    () => this.quedadas()?.proximas.find((q) => q.miRespuesta === 'voy' || q.soyProponente) ?? null,
  );

  constructor() {
    addIcons({ add, chevronForward, createOutline, notificationsOutline });
  }

  // Cada vez que se entra en la pantalla, por si algo ha cambiado
  ionViewWillEnter() {
    void this.cargar();
  }

  async cargar(evento?: RefresherCustomEvent) {
    try {
      const [grupos, quedadas, horario, avisos] = await Promise.all([
        this.api.grupos(),
        this.api.misQuedadas(),
        this.api.horario(),
        this.api.avisosSinLeer(),
      ]);
      this.grupos.set(grupos);
      this.quedadas.set(quedadas);
      this.horarioVacio.set(horario.franjas.length === 0);
      this.contadores.avisosSinLeer.set(avisos.total);
      this.contadores.sinResponder.set(quedadas.pendientes.length);
      void this.contarHuecos(grupos); // sin esperar: la lista ya se ve
    } catch (error) {
      await this.avisos.error(error);
    } finally {
      await evento?.target.complete(); // termina el "tirar para recargar"
    }
  }

  // Pide los huecos de cada grupo a la vez. Solo llegan números:
  // el cálculo se hace en el servidor, como siempre.
  private async contarHuecos(grupos: Grupo[]) {
    const cuentas = await Promise.all(
      grupos.map(async (g) => {
        try {
          const huecos = await this.api.huecos(g.id, MINUTOS_HUECO);
          const total = huecos.semanas[0].dias.reduce((suma, d) => suma + d.huecos.length, 0);
          return [g.id, total] as const;
        } catch {
          return [g.id, -1] as const; // -1: no se ha podido calcular
        }
      }),
    );
    this.huecosPorGrupo.set(Object.fromEntries(cuentas));
  }

  // La línea gris: "5 personas · 7 huecos de 2 h esta semana"
  subtitulo(g: Grupo) {
    if (g.esPersona && g.numMiembros < 2) return 'Todavía no ha aceptado la invitación';
    const partes: string[] = [];
    if (!g.esPersona) partes.push(`${g.numMiembros} ${g.numMiembros === 1 ? 'persona' : 'personas'}`);
    if (g.sinCuenta) partes.push('Invitada sin cuenta');
    partes.push(this.textoHuecos(g));
    return partes.filter(Boolean).join(' · ');
  }

  private textoHuecos(grupo: Grupo) {
    const n = this.huecosPorGrupo()[grupo.id];
    if (n === undefined || n < 0) return ''; // aún no se sabe
    if (n === 0) return 'Sin huecos de 2 h esta semana';
    return `${n} ${n === 1 ? 'hueco' : 'huecos'} de 2 h esta semana`;
  }

  fecha(q: Quedada) {
    return fechaLarga(q.fecha);
  }

  horas(q: Quedada) {
    return `${horaTexto(q.minutoInicio)} – ${horaTexto(q.minutoInicio + q.duracionMinutos)}`;
  }

  // El botón "Invitar": crea un grupo (o un vínculo de dos) y su primer enlace, listo para enviar
  async invitar() {
    const modal = await this.modales.create({ component: NuevoGrupoModalComponent });
    await modal.present();
    const { data } = await modal.onWillDismiss<NuevoGrupo>();
    if (!data) return;
    try {
      const grupo = await this.api.crearGrupo(data);
      const invitacion = await this.api.crearInvitacion(grupo.id);
      const ventana = await this.modales.create({
        component: EnlaceListoModalComponent,
        componentProps: { enlace: invitacion.enlace, nombreGrupo: grupo.nombre, maxPersonas: grupo.maxPersonas },
      });
      await ventana.present();
      await ventana.onWillDismiss();
      await this.router.navigateByUrl(`/inicio/grupos/${grupo.id}`);
    } catch (error) {
      await this.avisos.error(error);
    }
  }
}
