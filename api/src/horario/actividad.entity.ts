import {
  Column,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Usuaria } from '../usuarias/usuaria.entity';

// Una actividad del horario (Clase, Trabajo, Gym...). PRIVADA: solo la ve su dueña.
@Entity('actividades')
export class Actividad {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  nombre: string;

  // Color pastel en hexadecimal, por ejemplo #FFD6CC
  @Column({ length: 7 })
  color: string;

  // Muchas actividades pertenecen a una usuaria (N:1).
  // CASCADE: si se borra la usuaria, se borran sus actividades.
  @Index()
  @ManyToOne(() => Usuaria, { nullable: false, onDelete: 'CASCADE' })
  usuaria: Usuaria;
}
