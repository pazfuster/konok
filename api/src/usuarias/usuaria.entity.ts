import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

// Una persona que usa KONOK. Solo guardamos su nombre y su email de Google.
@Entity('usuarias')
export class Usuaria {
  // uuid: identificador aleatorio, imposible de adivinar (a diferencia de 1, 2, 3...)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  nombre: string;

  @Column({ unique: true })
  email: string;
}
