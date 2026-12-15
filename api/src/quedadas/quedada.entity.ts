import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Grupo } from '../grupos/grupo.entity';
import { Usuaria } from '../usuarias/usuaria.entity';
import { Respuesta } from './respuesta.entity';

// Un plan propuesto en un hueco del grupo.
// No guardamos si "sale": se calcula contando los "Voy".
//
// La hora se guarda como "hora de pared" de España (fecha + minuto),
// igual que la semana base. Así se compara directamente con los huecos
// y no hay que convertir zonas horarias.
@Entity('quedadas')
@Index(['grupoId', 'fecha'])
@Check('"minutoInicio" BETWEEN 480 AND 1410 AND "minutoInicio" % 30 = 0')
@Check('"duracionMinutos" >= 30 AND "duracionMinutos" % 30 = 0')
@Check('"minutoInicio" + "duracionMinutos" <= 1440') // termina como tarde a las 24:00
export class Quedada {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Solo el día, sin hora: 'AAAA-MM-DD'
  @Column({ type: 'date' })
  fecha: string;

  // Minutos desde las 00:00, como en las franjas
  @Column({ type: 'smallint' })
  minutoInicio: number;

  @Column({ type: 'smallint' })
  duracionMinutos: number;

  // Opcional, por eso puede ser null
  @Column({ type: 'varchar', length: 80, nullable: true })
  lugar: string | null;

  @Column('uuid')
  grupoId: string;

  @ManyToOne(() => Grupo, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'grupoId' })
  grupo: Grupo;

  // Quien la propone, y la única que puede cancelarla
  @Index()
  @Column('uuid')
  proponenteId: string;

  @ManyToOne(() => Usuaria, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'proponenteId' })
  proponente: Usuaria;

  @OneToMany(() => Respuesta, (respuesta) => respuesta.quedada)
  respuestas: Respuesta[];

  // La rellena la base de datos al crearla
  @CreateDateColumn({ type: 'timestamptz' })
  creadaEn: Date;
}
