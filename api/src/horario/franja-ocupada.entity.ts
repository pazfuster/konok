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

// Media hora ocupada de la semana tipo. PRIVADA: solo la ve su dueña.
// Lo que no está guardado aquí se considera tiempo libre.
@Entity('franjas_ocupadas')
// Una usuaria no puede tener dos veces la misma franja
@Unique(['usuariaId', 'diaSemana', 'minutoInicio'])
// Reglas que comprueba la propia base de datos
@Check('"diaSemana" BETWEEN 1 AND 7')
@Check('"minutoInicio" BETWEEN 480 AND 1410 AND "minutoInicio" % 30 = 0')
export class FranjaOcupada {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // 1 = lunes ... 7 = domingo
  @Column({ type: 'smallint' })
  diaSemana: number;

  // Minutos desde las 00:00. Las 8:00 son 480 y la última franja (23:30) es 1410
  @Column({ type: 'smallint' })
  minutoInicio: number;

  // La columna con el id, para leerla sin cargar la actividad entera
  @Index()
  @Column('uuid')
  actividadId: string;

  @ManyToOne(() => Actividad, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'actividadId' })
  actividad: Actividad;

  @Column('uuid')
  usuariaId: string;

  @ManyToOne(() => Usuaria, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'usuariaId' })
  usuaria: Usuaria;
}
