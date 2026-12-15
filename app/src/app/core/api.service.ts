import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { firstValueFrom } from 'rxjs';

import type {
  Actividad,
  Aviso,
  CambioSemana,
  Disponibilidad,
  DuracionVinculo,
  Franja,
  Grupo,
  GrupoDetalle,
  Horario,
  Huecos,
  Invitacion,
  MisQuedadas,
  NuevaQuedada,
  NuevoGrupo,
  PreferenciasAvisos,
  Quedada,
  Usuaria,
  ValorRespuesta,
  VistaInvitacion,
  Rotacion,
} from './modelos';

// La dirección de la API. Es relativa: en el ordenador, el proxy de Angular
// la reenvía a localhost:3000, y en internet lo hará Netlify.
// Así la app y la API parecen la misma web y la cookie de sesión funciona.
const API = '/api';

// Todas las llamadas a la API, en un solo sitio.
// Devuelven promesas para poder usar async/await en las páginas.
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  // Convierte el Observable de HttpClient en una promesa
  private pedir<T>(peticion: Observable<T>) {
    return firstValueFrom(peticion);
  }

  // ---------- Sesión ----------

  yo() {
    return this.pedir(this.http.get<Usuaria>(`${API}/auth/yo`));
  }

  // Entrar sin cuenta desde un enlace de invitación, solo con el nombre.
  // La API crea la sesión (cookie) y nos dice a qué grupo ir.
  entrarComoInvitada(codigo: string, nombre: string) {
    return this.pedir(this.http.post<{ grupoId: string }>(`${API}/auth/invitada`, { codigo, nombre }));
  }

  salir() {
    return this.pedir(this.http.post<void>(`${API}/auth/salir`, {}));
  }

  // Borra la cuenta y todos sus datos
  borrarCuenta() {
    return this.pedir(this.http.delete<void>(`${API}/auth/yo`));
  }

  // ---------- Mi horario ----------

  horario() {
    return this.pedir(this.http.get<Horario>(`${API}/horario`));
  }

  guardarFranjas(franjas: Franja[]) {
    return this.pedir(this.http.put<Horario>(`${API}/horario/franjas`, { franjas }));
  }

  // Cambios solo para la semana que empieza ese lunes
  guardarCambiosSemana(lunes: string, cambios: CambioSemana[]) {
    return this.pedir(this.http.put<Horario>(`${API}/horario/semanas/${lunes}`, { cambios }));
  }

  cambiarRotacion(rotacion: Rotacion) {
    return this.pedir(this.http.patch<Horario>(`${API}/horario/rotacion`, rotacion));
  }

  cambiarDisponibilidad(cambios: Partial<Disponibilidad>) {
    return this.pedir(this.http.patch<Horario>(`${API}/horario/disponibilidad`, cambios));
  }

  crearActividad(datos: { nombre: string; color: string }) {
    return this.pedir(this.http.post<Actividad>(`${API}/horario/actividades`, datos));
  }

  cambiarActividad(id: string, datos: { nombre: string; color: string }) {
    return this.pedir(this.http.patch<Actividad>(`${API}/horario/actividades/${id}`, datos));
  }

  borrarActividad(id: string) {
    return this.pedir(this.http.delete<void>(`${API}/horario/actividades/${id}`));
  }

  // ---------- Grupos ----------

  grupos() {
    return this.pedir(this.http.get<Grupo[]>(`${API}/grupos`));
  }

  crearGrupo(datos: NuevoGrupo) {
    return this.pedir(this.http.post<Grupo>(`${API}/grupos`, datos));
  }

  grupo(id: string) {
    return this.pedir(this.http.get<GrupoDetalle>(`${API}/grupos/${id}`));
  }

  // El color con el que yo veo el grupo
  cambiarMiColor(id: string, color: string) {
    return this.pedir(this.http.put<GrupoDetalle>(`${API}/grupos/${id}/mi-color`, { color }));
  }

  renovarGrupo(id: string, duracion: DuracionVinculo) {
    return this.pedir(this.http.post<GrupoDetalle>(`${API}/grupos/${id}/renovar`, { duracion }));
  }

  borrarGrupo(id: string) {
    return this.pedir(this.http.delete<void>(`${API}/grupos/${id}`));
  }

  salirDelGrupo(id: string) {
    return this.pedir(this.http.delete<void>(`${API}/grupos/${id}/miembros/yo`));
  }

  // ---------- Invitaciones ----------

  invitaciones(grupoId: string) {
    return this.pedir(this.http.get<Invitacion[]>(`${API}/grupos/${grupoId}/invitaciones`));
  }

  crearInvitacion(grupoId: string) {
    return this.pedir(this.http.post<Invitacion>(`${API}/grupos/${grupoId}/invitaciones`, {}));
  }

  anularInvitacion(grupoId: string, invitacionId: string) {
    return this.pedir(this.http.delete<void>(`${API}/grupos/${grupoId}/invitaciones/${invitacionId}`));
  }

  verInvitacion(codigo: string) {
    return this.pedir(this.http.get<VistaInvitacion>(`${API}/invitaciones/${codigo}`));
  }

  unirse(codigo: string) {
    return this.pedir(this.http.post<{ grupoId: string }>(`${API}/invitaciones/${codigo}/unirse`, {}));
  }

  // ---------- Huecos y quedadas ----------

  huecos(grupoId: string, duracionMinima: number) {
    return this.pedir(this.http.get<Huecos>(`${API}/grupos/${grupoId}/huecos`, { params: { duracionMinima } }));
  }

  quedadasDelGrupo(grupoId: string) {
    return this.pedir(this.http.get<Quedada[]>(`${API}/grupos/${grupoId}/quedadas`));
  }

  proponerQuedada(grupoId: string, datos: NuevaQuedada) {
    return this.pedir(this.http.post<Quedada>(`${API}/grupos/${grupoId}/quedadas`, datos));
  }

  misQuedadas() {
    return this.pedir(this.http.get<MisQuedadas>(`${API}/quedadas`));
  }

  responder(quedadaId: string, valor: ValorRespuesta) {
    return this.pedir(this.http.put<Quedada>(`${API}/quedadas/${quedadaId}/respuesta`, { valor }));
  }

  quedada(quedadaId: string) {
    return this.pedir(this.http.get<Quedada>(`${API}/quedadas/${quedadaId}`));
  }

  cambiarLugar(quedadaId: string, lugar: string) {
    return this.pedir(this.http.patch<Quedada>(`${API}/quedadas/${quedadaId}`, { lugar }));
  }

  cancelarQuedada(quedadaId: string) {
    return this.pedir(this.http.delete<void>(`${API}/quedadas/${quedadaId}`));
  }

  // ---------- Avisos ----------

  avisos() {
    return this.pedir(this.http.get<Aviso[]>(`${API}/avisos`));
  }

  avisosSinLeer() {
    return this.pedir(this.http.get<{ total: number }>(`${API}/avisos/no-leidos`));
  }

  marcarAvisoLeido(id: string) {
    return this.pedir(this.http.put<void>(`${API}/avisos/${id}/leido`, {}));
  }

  marcarAvisosLeidos() {
    return this.pedir(this.http.post<void>(`${API}/avisos/leidos`, {}));
  }

  preferenciasAvisos() {
    return this.pedir(this.http.get<PreferenciasAvisos>(`${API}/avisos/preferencias`));
  }

  cambiarPreferenciasAvisos(cambios: Partial<PreferenciasAvisos>) {
    return this.pedir(this.http.patch<PreferenciasAvisos>(`${API}/avisos/preferencias`, cambios));
  }
}
