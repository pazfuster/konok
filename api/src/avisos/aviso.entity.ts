import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Grupo } from '../grupos/grupo.entity';
import { Quedada } from '../quedadas/quedada.entity';
import { Usuaria } from '../usuarias/usuaria.entity';

export enum TipoAviso {
  PROPUESTA = 'propuesta', // te proponen una quedada
  CANCELADA = 'cancelada', // cancelan una quedada
  NO_PUEDE = 'no_puede', // alguien no puede ir a tu quedada
  NUEVA_MIEMBRO = 'nueva_miembro', // alguien entra en tu grupo
  CADUCA = 'caduca', // un grupo caduca pronto
  REVISAR = 'revisar', // recordatorio de revisar tu horario
}

// Un aviso dentro de la app (la campana de Inicio).
// El texto se guarda ya escrito: así se puede leer aunque luego se
// cancele la quedada. Solo lleva lo que la destinataria ya podía ver.
@Entity('avisos')
@Index(['usuariaId', 'creadoEn'])
export class Aviso {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // A quién va dirigido
  @Column('uuid')
  usuariaId: string;

  @ManyToOne(() => Usuaria, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'usuariaId' })
  usuaria: Usuaria;

  @Column({ type: 'enum', enum: TipoAviso })
  tipo: TipoAviso;

  @Column({ length: 120 })
  texto: string;

  @Column({ length: 160 })
  detalle: string;

  // Si se borra el grupo, sus avisos ya no sirven: CASCADE
  @Column({ type: 'uuid', nullable: true })
  grupoId: string | null;

  @ManyToOne(() => Grupo, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'grupoId' })
  grupo: Grupo;

  // Si se cancela la quedada, el aviso se queda pero ya no enlaza a ella
  @Column({ type: 'uuid', nullable: true })
  quedadaId: string | null;

  @ManyToOne(() => Quedada, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'quedadaId' })
  quedada: Quedada;

  @Column({ default: false })
  leido: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  creadoEn: Date;
}
