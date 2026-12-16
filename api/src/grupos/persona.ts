import type { Grupo } from './grupo.entity';
import type { Miembro } from './miembro.entity';

// Un vínculo entre dos personas es un grupo con un máximo de 2.
// En la app sale en "Personas" en vez de en "Grupos".
export function esPersona(grupo: Pick<Grupo, 'maxPersonas'>) {
  return grupo.maxPersonas === 2;
}

// La otra persona del vínculo, o undefined si todavía no ha entrado.
// Hace falta haber cargado los miembros con su usuaria.
export function laOtra(miembros: Miembro[], yoId: string) {
  return miembros.find((m) => m.usuariaId !== yoId)?.usuaria;
}

// Cómo se llama el grupo para mí. En un vínculo de dos, cada una ve el
// nombre de la otra; hasta que entra, el que escribió quien la invitó.
export function nombreParaMi(
  grupo: Pick<Grupo, 'maxPersonas' | 'nombre'>,
  miembros: Miembro[],
  yoId: string,
) {
  if (!esPersona(grupo)) return grupo.nombre;
  return laOtra(miembros, yoId)?.nombre ?? grupo.nombre;
}
