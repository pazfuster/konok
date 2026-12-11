import {
  Column,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Grupo } from './grupo.entity';

// Enlace para unirse a un grupo.
@Entity('invitaciones')
export class Invitacion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Código aleatorio largo que va en el enlace
  @Column({ unique: true })
  codigo: string;

  @Column({ type: 'timestamptz' })
  caducaEn: Date;

  // La creadora puede anularla antes de que caduque
  @Column({ default: false })
  anulada: boolean;

  @Index()
  @ManyToOne(() => Grupo, { nullable: false, onDelete: 'CASCADE' })
  grupo: Grupo;
}
