import { Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Usuaria } from '../usuarias/usuaria.entity';
import { Grupo } from './grupo.entity';

// Tabla intermedia de la relación N:M entre usuarias y grupos.
// La clave primaria son las dos columnas juntas, así que
// nadie puede estar dos veces en el mismo grupo.
@Entity('miembros')
export class Miembro {
  @PrimaryColumn('uuid')
  grupoId: string;

  @Index()
  @PrimaryColumn('uuid')
  usuariaId: string;

  @ManyToOne(() => Grupo, (grupo) => grupo.miembros, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'grupoId' })
  grupo: Grupo;

  @ManyToOne(() => Usuaria, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'usuariaId' })
  usuaria: Usuaria;
}
