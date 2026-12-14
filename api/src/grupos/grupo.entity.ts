import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Usuaria } from '../usuarias/usuaria.entity';
import { Miembro } from './miembro.entity';

// Un grupo de personas que buscan huecos en común.
@Entity('grupos')
export class Grupo {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  nombre: string;

  // Color pastel en hexadecimal
  @Column({ length: 7 })
  color: string;

  @Column({ type: 'smallint' })
  maxPersonas: number;

  // Fecha en la que termina el vínculo y el grupo deja de existir
  @Column({ type: 'timestamptz' })
  caducaEn: Date;

  // La única que puede invitar
  @Index()
  @Column('uuid')
  creadoraId: string;

  @ManyToOne(() => Usuaria, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'creadoraId' })
  creadora: Usuaria;

  // El otro lado de la relación (1:N). No crea columna: permite
  // obtener los miembros a partir del grupo.
  @OneToMany(() => Miembro, (miembro) => miembro.grupo)
  miembros: Miembro[];
}
