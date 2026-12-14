import { Aviso } from '../avisos/aviso.entity';
import { Grupo } from '../grupos/grupo.entity';
import { Invitacion } from '../grupos/invitacion.entity';
import { Miembro } from '../grupos/miembro.entity';
import { Actividad } from '../horario/actividad.entity';
import { CambioSemana } from '../horario/cambio-semana.entity';
import { FranjaOcupada } from '../horario/franja-ocupada.entity';
import { Quedada } from '../quedadas/quedada.entity';
import { Respuesta } from '../quedadas/respuesta.entity';
import { Usuaria } from '../usuarias/usuaria.entity';

// Todas las tablas de la base de datos. Las usan la API (app.module.ts)
// y la herramienta de migraciones (data-source.ts).
export const ENTIDADES = [
  Usuaria,
  Actividad,
  FranjaOcupada,
  Grupo,
  Miembro,
  Invitacion,
  Quedada,
  Respuesta,
  Aviso,
  CambioSemana,
];
