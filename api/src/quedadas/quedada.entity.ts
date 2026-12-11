import {
  Column,
  Entity,
  Index,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Grupo } from '../grupos/grupo.entity';
import { Usuaria } from '../usuarias/usuaria.entity';
import { Respuesta } from './respuesta.entity';

// Un plan propuesto en un hueco del grupo.
// No guardamos si "sale": se calcula contando los "Voy".
@Entity('quedadas')
export class Quedada {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // timestamptz: fecha y hora con zona horaria, sin líos con el cambio de hora
  @Column({ type: 'timestamptz' })
  inicio: Date;

  @Column({ type: 'smallint' })
  duracionMinutos: number;

  // Opcional, por eso puede ser null
  @Column({ type: 'varchar', nullable: true })
  lugar: string | null;

  @Index()
  @ManyToOne(() => Grupo, { nullable: false, onDelete: 'CASCADE' })
  grupo: Grupo;

  // Quien la propone, y la única que puede cancelarla
  @Index()
  @ManyToOne(() => Usuaria, { nullable: false, onDelete: 'CASCADE' })
  proponente: Usuaria;

  @OneToMany(() => Respuesta, (respuesta) => respuesta.quedada)
  respuestas: Respuesta[];
}
