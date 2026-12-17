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
  IonItem,
  IonList,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToggle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add, brushOutline, personOutline } from 'ionicons/icons';

import type { ResultadoActividad } from '../../componentes/actividad-modal/actividad-modal.component';
import { ActividadModalComponent } from '../../componentes/actividad-modal/actividad-modal.component';
import { ApiService } from '../../core/api.service';
import { AvisosService } from '../../core/avisos.service';
import { diasEntre, fechaLarga, horaTexto, hoyEnMadrid, lunesDe, rangoSemana, sumarDias } from '../../core/formato';
import type { Actividad, CambioSemana, Disponibilidad, Horario, Quedada, Rotacion } from '../../core/modelos';

// Clave de una franja: '0-1-480' = base A, lunes a las 8:00
type Semana = Record<string, string>; // clave -> id de la actividad
// Clave de un cambio: '2026-12-14-480'. null = libre esa media hora
type Cambios = Record<string, string | null>;

const DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const MINUTOS = Array.from({ length: 32 }, (_, i) => 480 + i * 30); // 8:00 ... 23:30
const SUGERENCIAS = ['Clase', 'Trabajo', 'Gym', 'Familia'];
const BORRAR = 'borrar';
const LETRAS = ['A', 'B', 'C', 'D'];
// Horas para "Disponible para quedar": 8:00 ... 24:00
const HORAS = Array.from({ length: 33 }, (_, i) => 480 + i * 30);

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
    IonList,
    IonItem,
    IonSelect,
    IonSelectOption,
    IonToggle,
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
  readonly horas = HORAS;
  readonly letras = LETRAS;

  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly actividades = signal<Actividad[]>([]);
  readonly semana = signal<Semana>({}); // lo que se ve (con los cambios)
  readonly guardada = signal<Semana>({}); // lo que hay en la API
  readonly pincel = signal<string | null>(null); // actividad elegida o BORRAR
  // Cambios "solo esta semana" de las 4 semanas que se pueden ver
  readonly cambios = signal<Cambios>({});
  readonly cambiosGuardados = signal<Cambios>({});
  readonly disponibilidad = signal<Disponibilidad>({ desde: 480, hasta: 1440, pausada: false });
  // Horario rotativo y la semana base que se está pintando (0 = A)
  readonly rotacion = signal<Rotacion>({ numBases: 1, baseEstaSemana: 0 });
  readonly baseVista = signal(0);
  readonly bases = computed(() => LETRAS.slice(0, this.rotacion().numBases));

  // computed: se recalcula solo cuando cambian las signals que usa
  readonly colores = computed(() => new Map(this.actividades().map((a) => [a.id, a.color])));
  readonly cambioEnBase = computed(
    () => JSON.stringify(ordenar(this.semana())) !== JSON.stringify(ordenar(this.guardada())),
  );
  readonly hayCambios = computed(
    () =>
      this.cambioEnBase() ||
      JSON.stringify(ordenar(this.cambios())) !== JSON.stringify(ordenar(this.cambiosGuardados())),
  );

  // ---------- Ver una semana concreta con mis quedadas ----------
  // null = la semana base (se puede pintar); 0 = esta semana, 1, 2, 3 = las siguientes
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

  // La próxima quedada a la que voy y en qué pestaña está (0 = esta semana).
  // Sirve para avisar en la semana base, donde las quedadas no se pintan.
  readonly proximaQuedada = computed(() => {
    const hoy = hoyEnMadrid();
    const proximas = this.misQuedadas()
      .filter((q) => q.fecha >= hoy)
      .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.minutoInicio - b.minutoInicio);
    if (proximas.length === 0) return null;
    const q = proximas[0];
    const semana = Math.floor(diasEntre(this.lunesDeCadaSemana[0], q.fecha) / 7);
    if (semana >= this.lunesDeCadaSemana.length) return null;
    return { semana, texto: `${fechaLarga(q.fecha).toLowerCase()}, ${horaTexto(q.minutoInicio)}` };
  });

  // ¿La semana que se ve tiene cambios respecto a la semana base?
  readonly semanaConCambios = computed(() => {
    const vista = this.semanaVista();
    return vista !== null && this.cambiosDe(this.cambios(), this.lunesDeCadaSemana[vista]).length > 0;
  });

  cambiarSemana(valor: string) {
    if (valor.startsWith('base-')) {
      this.semanaVista.set(null);
      this.baseVista.set(Number(valor.slice(5)));
    } else {
      this.semanaVista.set(Number(valor));
    }
  }

  // Qué base toca una semana (0 = esta, 1 = la siguiente...): se van turnando
  baseDeSemana(vista: number) {
    const { numBases, baseEstaSemana } = this.rotacion();
    return (baseEstaSemana + vista) % numBases;
  }

  // El nombre de la pestaña de una base: "Semana base" o "Base A", "Base B"...
  nombreBase(base: number) {
    return this.rotacion().numBases === 1 ? 'Semana base' : `Base ${LETRAS[base]}`;
  }

  // La fecha de un día (1 = lunes) de la semana que se ve
  private fechaDe(vista: number, dia: number) {
    return sumarDias(this.lunesDeCadaSemana[vista], dia - 1);
  }

  // Qué actividad hay en una media hora de lo que se ve: en una semana
  // concreta manda el cambio (si lo hay) y si no, la semana base
  valorEn(dia: number, minuto: number) {
    const vista = this.semanaVista();
    if (vista !== null) {
      const clave = `${this.fechaDe(vista, dia)}-${minuto}`;
      if (clave in this.cambios()) return this.cambios()[clave] ?? undefined;
    }
    return this.semana()[this.claveBase(dia, minuto)];
  }

  // La clave en la semana base que se ve o, en una semana concreta,
  // en la base que le toca a esa semana
  private claveBase(dia: number, minuto: number) {
    const vista = this.semanaVista();
    const base = vista === null ? this.baseVista() : this.baseDeSemana(vista);
    return `${base}-${dia}-${minuto}`;
  }

  // ---------- Horario rotativo ----------
  // Se guarda en cuanto se cambia (como la disponibilidad)

  async cambiarRotacion(cambio: Partial<Rotacion>) {
    const nueva = { ...this.rotacion(), ...cambio };
    // Si baja el número de bases, la que toca tiene que seguir existiendo
    if (nueva.baseEstaSemana >= nueva.numBases) nueva.baseEstaSemana = 0;
    if (this.hayCambios()) {
      await this.avisos.exito('Guarda o descarta antes lo que has pintado');
      this.rotacion.update((r) => ({ ...r })); // vuelve a poner lo de antes
      return;
    }
    // Al quitar bases se borra lo pintado en ellas: mejor preguntar
    const seBorran = Object.keys(this.guardada()).some((k) => Number(k.split('-')[0]) >= nueva.numBases);
    if (seBorran) {
      const seguro = await this.avisos.confirmar(
        'Quitar semanas base',
        `Se borrará lo que has pintado en la base ${LETRAS.slice(nueva.numBases, this.rotacion().numBases).join(', ')}.`,
        'Quitar',
      );
      if (!seguro) {
        this.rotacion.update((r) => ({ ...r }));
        return;
      }
    }
    try {
      this.ponerHorario(await this.api.cambiarRotacion(nueva));
    } catch (error) {
      await this.avisos.error(error);
      this.rotacion.update((r) => ({ ...r }));
    }
  }

  // Fuera de "Disponible para quedar": se ve más apagado
  fuera(minuto: number) {
    const { desde, hasta } = this.disponibilidad();
    return minuto < desde || minuto >= hasta;
  }

  // "Deshacer": la semana que se ve vuelve a ser como la semana base
  deshacerSemana() {
    const vista = this.semanaVista();
    if (vista === null) return;
    const dias = this.diasDe(this.lunesDeCadaSemana[vista]);
    this.cambios.update((c) => Object.fromEntries(Object.entries(c).filter(([k]) => !dias.has(k.slice(0, 10)))));
  }

  private diasDe(lunes: string) {
    return new Set([0, 1, 2, 3, 4, 5, 6].map((i) => sumarDias(lunes, i)));
  }

  // Los cambios de una semana, como los pide la API
  private cambiosDe(cambios: Cambios, lunes: string): CambioSemana[] {
    const dias = this.diasDe(lunes);
    return Object.entries(cambios)
      .filter(([clave]) => dias.has(clave.slice(0, 10)))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([clave, actividadId]) => ({
        fecha: clave.slice(0, 10),
        minutoInicio: Number(clave.slice(11)),
        actividadId,
      }));
  }

  // ---------- Disponible para quedar y pausa ----------
  // Se guardan en cuanto se cambian

  async cambiarDisponibilidad(cambio: Partial<Disponibilidad>) {
    try {
      const { disponibilidad } = await this.api.cambiarDisponibilidad(cambio);
      this.disponibilidad.set(disponibilidad);
      if (cambio.pausada !== undefined) {
        await this.avisos.exito(cambio.pausada ? 'Disponibilidad en pausa' : 'Vuelves a estar disponible');
      }
    } catch (error) {
      await this.avisos.error(error);
      // vuelve a poner lo que había (crea una copia para que se repinte)
      this.disponibilidad.update((d) => ({ ...d }));
    }
  }

  // Mientras se arrastra el dedo: poner la actividad o quitarla
  private modo: 'poner' | 'quitar' | null = null;

  constructor() {
    addIcons({ add, brushOutline, personOutline });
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
      const horario = await this.api.horario();
      this.ponerHorario(horario);
      // Si no hay pincel elegido, cogemos la primera actividad
      if (!this.pincel() && horario.actividades.length > 0) {
        this.pincel.set(horario.actividades[0].id);
      }
    } catch (error) {
      await this.avisos.error(error);
    } finally {
      this.cargando.set(false);
    }
  }

  // Pasa lo que devuelve la API a las signals de la pantalla
  private ponerHorario({ actividades, franjas, cambios, disponibilidad, rotacion }: Horario) {
    const semana: Semana = {};
    for (const f of franjas) {
      semana[`${f.base ?? 0}-${f.diaSemana}-${f.minutoInicio}`] = f.actividadId;
    }
    const deLaSemana: Cambios = {};
    for (const c of cambios) {
      deLaSemana[`${c.fecha}-${c.minutoInicio}`] = c.actividadId;
    }
    this.actividades.set(actividades);
    this.semana.set(semana);
    this.guardada.set({ ...semana });
    this.cambios.set(deLaSemana);
    this.cambiosGuardados.set({ ...deLaSemana });
    this.disponibilidad.set(disponibilidad);
    this.rotacion.set(rotacion);
    if (this.baseVista() >= rotacion.numBases) this.baseVista.set(0);
  }

  colorDe(dia: number, minuto: number) {
    const id = this.valorEn(dia, minuto);
    return id ? this.colores().get(id) : undefined;
  }

  // ---------- Pintar con el dedo ----------
  // Usamos "pointer events": funcionan igual con el dedo y con el ratón.

  empezar(evento: PointerEvent) {
    const clave = this.claveEn(evento);
    if (!clave) return;
    const pincel = this.pincel();
    if (!pincel) {
      void this.avisos.exito('Elige primero una actividad');
      return;
    }
    evento.preventDefault();
    // Si tocas una franja que ya tiene esa actividad, el gesto borra
    const [dia, minuto] = clave.split('-').map(Number);
    this.modo = pincel === BORRAR || this.valorEn(dia, minuto) === pincel ? 'quitar' : 'poner';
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
    const [dia, minuto] = clave.split('-').map(Number);
    const actual = this.valorEn(dia, minuto);
    let nuevo: string | undefined; // undefined = libre
    if (this.modo === 'poner' && actual !== this.pincel()) nuevo = this.pincel()!;
    else if (this.modo === 'quitar' && actual) nuevo = undefined;
    else return; // ya estaba así

    const vista = this.semanaVista();
    const claveBase = this.claveBase(dia, minuto);
    if (vista === null) {
      // Semana base: se cambia para todas las semanas en las que toca
      this.semana.update((s) => {
        const copia = { ...s };
        if (nuevo) copia[claveBase] = nuevo;
        else delete copia[claveBase];
        return copia;
      });
    } else {
      // Una semana concreta: se guarda como cambio solo de esa fecha.
      // Si queda igual que la semana base, ya no hace falta el cambio.
      const fecha = `${this.fechaDe(vista, dia)}-${minuto}`;
      this.cambios.update((c) => {
        const copia = { ...c };
        if (nuevo === this.semana()[claveBase]) delete copia[fecha];
        else copia[fecha] = nuevo ?? null;
        return copia;
      });
    }
  }

  // ---------- Guardar ----------

  async guardar() {
    this.guardando.set(true);
    try {
      if (this.cambioEnBase()) {
        const franjas = Object.entries(this.semana()).map(([clave, actividadId]) => {
          const [base, dia, minuto] = clave.split('-').map(Number);
          return { base, diaSemana: dia, minutoInicio: minuto, actividadId };
        });
        await this.api.guardarFranjas(franjas);
        this.guardada.set({ ...this.semana() });
      }
      // Cada semana concreta que ha cambiado se guarda aparte
      for (const lunes of this.lunesDeCadaSemana) {
        const ahora = this.cambiosDe(this.cambios(), lunes);
        if (JSON.stringify(ahora) !== JSON.stringify(this.cambiosDe(this.cambiosGuardados(), lunes))) {
          await this.api.guardarCambiosSemana(lunes, ahora);
        }
      }
      this.cambiosGuardados.set({ ...this.cambios() });
      await this.avisos.exito('Horario guardado');
    } catch (error) {
      await this.avisos.error(error);
    } finally {
      this.guardando.set(false);
    }
  }

  descartar() {
    this.semana.set({ ...this.guardada() });
    this.cambios.set({ ...this.cambiosGuardados() });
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
        // y sus cambios de semana (la API también los borra)
        const sinCambios = (c: Cambios) =>
          Object.fromEntries(Object.entries(c).filter(([, id]) => id !== actividad.id));
        this.cambios.update(sinCambios);
        this.cambiosGuardados.update(sinCambios);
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
function ordenar(semana: Semana | Cambios) {
  return Object.entries(semana).sort(([a], [b]) => a.localeCompare(b));
}
