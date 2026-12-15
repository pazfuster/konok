import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

// Una persona que usa KONOK. De Google solo guardamos su nombre y su email.
// Las "invitadas" entran sin cuenta desde un enlace: solo tienen nombre.
@Entity('usuarias')
export class Usuaria {
  // uuid: identificador aleatorio, imposible de adivinar (a diferencia de 1, 2, 3...)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  nombre: string;

  // null = invitada sin cuenta de Google
  @Column({ type: 'varchar', unique: true, nullable: true })
  email: string | null;

  // Cuándo cambió su horario por última vez (para recordarle revisarlo)
  @Column({ type: 'timestamptz', default: () => 'now()' })
  horarioRevisadoEn: Date;

  // Horario rotativo: cuántas semanas base se van turnando (1 = siempre
  // la misma) y el lunes de una semana en la que tocó la A. Con eso se
  // calcula qué base toca cualquier semana.
  @Column({ type: 'smallint', default: 1 })
  numBases: number;

  @Column({ type: 'date', nullable: true })
  lunesBaseA: string | null;

  // "Disponible para quedar": fuera de esta franja nunca aparece libre.
  // Minutos desde las 00:00; por defecto, todo el día (8:00 a 24:00).
  @Column({ type: 'smallint', default: 480 })
  disponibleDesde: number;

  @Column({ type: 'smallint', default: 1440 })
  disponibleHasta: number;

  // "Pausar disponibilidad" (exámenes, vacaciones...): la ven ocupada
  @Column({ default: false })
  pausada: boolean;

  // Qué avisos quiere recibir. Todos activados al principio.
  @Column({ default: true })
  avisoPropuestas: boolean;

  @Column({ default: true })
  avisoNoPuede: boolean;

  @Column({ default: true })
  avisoNuevaMiembro: boolean;

  @Column({ default: true })
  avisoCaducidad: boolean;

  @Column({ default: true })
  avisoRevisar: boolean;
}
