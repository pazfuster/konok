import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

// Una persona que usa KONOK. De Google solo guardamos su nombre y su email.
@Entity('usuarias')
export class Usuaria {
  // uuid: identificador aleatorio, imposible de adivinar (a diferencia de 1, 2, 3...)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  nombre: string;

  @Column({ unique: true })
  email: string;

  // Cuándo cambió su horario por última vez (para recordarle revisarlo)
  @Column({ type: 'timestamptz', default: () => 'now()' })
  horarioRevisadoEn: Date;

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
