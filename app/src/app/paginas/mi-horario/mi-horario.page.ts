import { Component, computed, HostListener, inject, signal } from '@angular/core';
import type { ViewWillEnter } from '@ionic/angular';
import {
  IonButton,
  IonButtons,
  IonChip,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonLabel,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add, brushOutline } from 'ionicons/icons';

import type { ResultadoActividad } from '../../componentes/actividad-modal/actividad-modal.component';
import { ActividadModalComponent } from '../../componentes/actividad-modal/actividad-modal.component';
import { ApiService } from '../../core/api.service';
import { AvisosService } from '../../core/avisos.service';
import { diasEntre, horaTexto, hoyEnMadrid, lunesDe, rangoSemana, sumarDias } from '../../core/formato';
import type { Actividad, Quedada } from '../../core/modelos';

// Clave de una franja: '1-480' = lunes a las 8:00
type Semana = Record<string, string>; // clave -> id de la actividad

const DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const MINUTOS = Array.from({ length: 32 }, (_, i) => 480 + i * 30); // 8:00 ... 23:30
const SUGERENCIAS = ['Clase', 'Trabajo', 'Gym', 'Familia'];
const BORRAR = 'borrar';

@Component({
  selector: 'app-mi-horario',
  templateUrl: 'mi-horario.page.html',
  styleUrls: ['mi-horario.page.scss'],
  imports: [
    IonSegment,
    IonSegmentButton,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonFooter,
    IonChip,
    IonLabel,
    IonIcon,
    IonSpinner,
  ],
})
export class MiHorarioPage implements ViewWillEnter {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisosService);
  private readonly modales = inject(ModalController);

  readonly dias = DIAS;
  readonly minutos = MINUTOS;
  readonly sugerencias = SUGERENCIAS;
  readonly BORRAR = BORRAR;
  readonly horaTexto = horaTexto;

  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly actividades = signal<Actividad[]>([]);
  readonly semana = signal<Semana>({}); // lo que se ve (con los cambios)
  readonly guardada = signal<Semana>({}); // lo que hay en la API
  readonly pincel = signal<string | null>(null); // actividad elegida o BORRAR

  // computed: se recalcula solo cuando cambian las signals que usa
  readonly colores = computed(() => new Map(this.actividades().map((a) => [a.id, a.color])));
  readonly hayCambios = computed(
    () => JSON.stringify(ordenar(this.semana())) !== JSON.stringify(ordenar(this.guardada())),
  );

  // ---------- Ver una semana concreta con mis quedadas ----------
  // null = la semana tipo (se puede pintar); 0 = esta semana, 1, 2, 3 = las siguientes
  readonly semanaVista = signal<number | null>(null);
  readonly lunesDeCadaSemana = [0, 1, 2, 3].map((i) => sumarDias(lunesDe(hoyEnMadrid()), 7 * i));
  readonly rangoSemana = rangoSemana;
  // Las quedadas a las que voy (las que propuse también cuentan como «Voy»)
  readonly misQuedadas = signal<Quedada[]>([]);

  // El número del día para la cabecera: 14, 15, 16...
  readonly numerosDeDia = computed(() => {
    const vista = this.semanaVista();
    if (vista === null) return null;
    return DIAS.map((_, i) => Number(sumarDias(this.lunesDeCadaSemana[vista], i).slice(8)));
  });

  // Dónde se pinta cada quedada en la cuadrícula (columna y filas)
  readonly bloques = computed(() => {
    const vista = this.semanaVista();
    if (vista === null) return [];
    const lunes = this.lunesDeCadaSemana[vista];
    return this.misQuedadas()
      .map((q) => ({ q, dia: diasEntre(lunes, q.fecha) }))
      .filter(({ dia }) => dia >= 0 && dia < 7)
      .map(({ q, dia }) => ({
        quedada: q,
        columna: dia + 2, // la columna 1 es la de las horas
        fila: (q.minutoInicio - 480) / 30 + 2, // la fila 1 es la de los días
        filas: q.duracionMinutos / 30,
      }));
  });

  cambiarSemana(valor: string) {
    this.semanaVista.set(valor === 'tipo' ? null : Number(valor));
  }

  // Mientras se arrastra el dedo: poner la actividad o quitarla
  private modo: 'poner' | 'quitar' | null = null;

  constructor() {
    addIcons({ add, brushOutline });
  }

  async ionViewWillEnter() {
    void this.cargarQuedadas(); // en paralelo con el horario
    if (!this.hayCambios()) {
      await this.cargar();
    }
  }

  async cargarQuedadas() {
    try {
      const { pendientes, proximas, pasadas } = await this.api.misQuedadas();
      this.misQuedadas.set([...pendientes, ...proximas, ...pasadas].filter((q) => q.miRespuesta === 'voy'));
    } catch (error) {
      await this.avisos.error(error);
    }
  }

  async cargar() {
    this.cargando.set(true);
    try {
      const { actividades, franjas } = await this.api.horario();
      const semana: Semana = {};
      for (const f of franjas) {
        semana[`${f.diaSemana}-${f.minutoInicio}`] = f.actividadId;
      }
      this.actividades.set(actividades);
      this.semana.set(semana);
      this.guardada.set({ ...semana });
      // Si no hay pincel elegido, cogemos la primera actividad
      if (!this.pincel() && actividades.length > 0) {
        this.pincel.set(actividades[0].id);
      }
    } catch (error) {
      await this.avisos.error(error);
    } finally {
      this.cargando.set(false);
    }
  }

  colorDe(dia: number, minuto: number) {
    const id = this.semana()[`${dia}-${minuto}`];
    return id ? this.colores().get(id) : undefined;
  }

  // ---------- Pintar con el dedo ----------
  // Usamos "pointer events": funcionan igual con el dedo y con el ratón.

  empezar(evento: PointerEvent) {
    // En una semana concreta solo se mira: la semana tipo se pinta en su vista
    if (this.semanaVista() !== null) return;
    const clave = this.claveEn(evento);
    if (!clave) return;
    const pincel = this.pincel();
    if (!pincel) {
      void this.avisos.exito('Elige primero una actividad');
      return;
    }
    evento.preventDefault();
    // Si tocas una franja que ya tiene esa actividad, el gesto borra
    this.modo = pincel === BORRAR || this.semana()[clave] === pincel ? 'quitar' : 'poner';
    this.aplicar(clave);
  }

  mover(evento: PointerEvent) {
    if (!this.modo) return;
    const clave = this.claveEn(evento);
    if (clave) this.aplicar(clave);
  }

  // Al levantar el dedo en cualquier parte de la pantalla
  @HostListener('window:pointerup')
  @HostListener('window:pointercancel')
  terminar() {
    this.modo = null;
  }

  // Qué franja hay debajo del dedo. elementFromPoint funciona aunque
  // el dedo haya salido de la casilla donde empezó.
  private claveEn(evento: PointerEvent) {
    const elemento = document.elementFromPoint(evento.clientX, evento.clientY);
    return elemento?.closest<HTMLElement>('[data-clave]')?.dataset['clave'] ?? null;
  }

  private aplicar(clave: string) {
    const actual = this.semana()[clave];
    if (this.modo === 'poner' && actual !== this.pincel()) {
      this.semana.update((s) => ({ ...s, [clave]: this.pincel()! }));
    } else if (this.modo === 'quitar' && actual) {
      this.semana.update((s) => {
        const copia = { ...s };
        delete copia[clave];
        return copia;
      });
    }
  }

  // ---------- Guardar ----------

  async guardar() {
    this.guardando.set(true);
    try {
      const franjas = Object.entries(this.semana()).map(([clave, actividadId]) => {
        const [dia, minuto] = clave.split('-').map(Number);
        return { diaSemana: dia, minutoInicio: minuto, actividadId };
      });
      await this.api.guardarFranjas(franjas);
      this.guardada.set({ ...this.semana() });
      await this.avisos.exito('Horario guardado');
    } catch (error) {
      await this.avisos.error(error);
    } finally {
      this.guardando.set(false);
    }
  }

  descartar() {
    this.semana.set({ ...this.guardada() });
  }

  // ---------- Actividades ----------

  elegir(actividad: Actividad) {
    // Tocar la actividad que ya estaba elegida abre su edición
    if (this.pincel() === actividad.id) {
      void this.editar(actividad);
    } else {
      this.pincel.set(actividad.id);
    }
  }

  async nueva(nombreInicial = '') {
    // Le pasamos los colores ya usados para que proponga uno distinto
    const coloresUsados = this.actividades().map((a) => a.color);
    const resultado = await this.abrirModal({ nombreInicial, coloresUsados });
    if (resultado?.accion !== 'guardar') return;
    try {
      const creada = await this.api.crearActividad({ nombre: resultado.nombre, color: resultado.color });
      this.actividades.update((lista) => [...lista, creada]);
      this.pincel.set(creada.id);
    } catch (error) {
      await this.avisos.error(error);
    }
  }

  private async editar(actividad: Actividad) {
    const resultado = await this.abrirModal({ actividad });
    try {
      if (resultado?.accion === 'guardar') {
        // Solo nombre y color: la API rechaza cualquier campo que no espera
        const cambiada = await this.api.cambiarActividad(actividad.id, {
          nombre: resultado.nombre,
          color: resultado.color,
        });
        this.actividades.update((lista) => lista.map((a) => (a.id === cambiada.id ? cambiada : a)));
      } else if (resultado?.accion === 'borrar') {
        const seguro = await this.avisos.confirmar(
          'Borrar actividad',
          `Se quitará «${actividad.nombre}» de todas sus franjas.`,
          'Borrar',
        );
        if (!seguro) return;
        await this.api.borrarActividad(actividad.id);
        // La API ya ha borrado sus franjas: las quitamos también aquí
        const sinElla = (s: Semana) => Object.fromEntries(Object.entries(s).filter(([, id]) => id !== actividad.id));
        this.semana.update(sinElla);
        this.guardada.update(sinElla);
        this.actividades.update((lista) => lista.filter((a) => a.id !== actividad.id));
        this.pincel.set(this.actividades()[0]?.id ?? null);
      }
    } catch (error) {
      await this.avisos.error(error);
    }
  }

  private async abrirModal(props: { actividad?: Actividad; nombreInicial?: string; coloresUsados?: string[] }) {
    const modal = await this.modales.create({ component: ActividadModalComponent, componentProps: props });
    await modal.present();
    const { data } = await modal.onWillDismiss<ResultadoActividad>();
    return data;
  }
}

// Para comparar dos semanas sin que importe el orden de las claves
function ordenar(semana: Semana) {
  return Object.entries(semana).sort(([a], [b]) => a.localeCompare(b));
}
