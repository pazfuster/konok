import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { Usuaria } from '../usuarias/usuaria.entity';
import { Quedada } from './quedada.entity';

export enum ValorRespuesta {
  VOY = 'voy',
  NO_PUEDO = 'no_puedo',
}

// Lo que responde una usuaria a una quedada. Si no hay fila, está pendiente.
// Clave primaria doble: una sola respuesta por persona y quedada.
@Entity('respuestas')
export class Respuesta {
  @PrimaryColumn('uuid')
  quedadaId: string;

  @Index()
  @PrimaryColumn('uuid')
  usuariaId: string;

  // enum: la base de datos solo acepta estos dos valores
  @Column({ type: 'enum', enum: ValorRespuesta })
  valor: ValorRespuesta;

  @ManyToOne(() => Quedada, (quedada) => quedada.respuestas, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'quedadaId' })
  quedada: Quedada;

  @ManyToOne(() => Usuaria, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'usuariaId' })
  usuaria: Usuaria;
}
