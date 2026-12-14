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
