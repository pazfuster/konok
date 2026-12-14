import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Usuaria } from '../usuarias/usuaria.entity';
import { Actividad } from './actividad.entity';

// Un cambio en una semana concreta respecto a la semana tipo
// ("solo esta semana"). PRIVADO, como las franjas.
//  - con actividad: esa media hora está ocupada esa fecha
//  - sin actividad (null): esa media hora está libre esa fecha
@Entity('cambios_semana')
@Unique(['usuariaId', 'fecha', 'minutoInicio'])
@Check('"minutoInicio" BETWEEN 480 AND 1410 AND "minutoInicio" % 30 = 0')
export class CambioSemana {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'date' })
  fecha: string;

  @Column({ type: 'smallint' })
  minutoInicio: number;

  // Si se borra la actividad, el cambio desaparece y vuelve la semana tipo
  @Index()
  @Column({ type: 'uuid', nullable: true })
  actividadId: string | null;

  @ManyToOne(() => Actividad, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'actividadId' })
  actividad: Actividad;

  @Column('uuid')
  usuariaId: string;

  @ManyToOne(() => Usuaria, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'usuariaId' })
  usuaria: Usuaria;
}
