import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { Usuaria } from '../src/usuarias/usuaria.entity';
import { borrarUsuarias, como, crearApp, crearUsuaria } from './utilidades';

// Disponibilidad por defecto: todo el día y sin pausa
const TODO_EL_DIA = { desde: 480, hasta: 1440, pausada: false };
const SIN_ROTACION = { numBases: 1, baseEstaSemana: 0 };

describe('Mi horario (e2e)', () => {
  let app: INestApplication<App>;
  let ana: Usuaria;
  let bea: Usuaria;
  let claseDeAna: { id: string };

  beforeAll(async () => {
    app = await crearApp();
    ana = await crearUsuaria(app, 'Ana');
    bea = await crearUsuaria(app, 'Bea');
    const res = await como(app, ana)
      .post('/horario/actividades')
      .send({ nombre: '  Clase  ', color: '#DDF4EF' })
      .expect(201);
    claseDeAna = res.body as { id: string };
  });

  afterAll(async () => {
    await borrarUsuarias(app, [ana, bea]);
    await app?.close();
  });

  it('sin sesión no se puede leer ningún horario', () =>
    request(app.getHttpServer()).get('/horario').expect(401));

  it('crea la actividad quitando los espacios del nombre', async () => {
    const res = await como(app, ana).get('/horario').expect(200);
    expect(res.body).toEqual({
      actividades: [{ id: claseDeAna.id, nombre: 'Clase', color: '#DDF4EF' }],
      franjas: [],
      cambios: [],
      disponibilidad: TODO_EL_DIA,
      rotacion: SIN_ROTACION,
    });
  });

  it('guarda y lee la semana base', async () => {
    const franjas = [
      { diaSemana: 1, minutoInicio: 480, actividadId: claseDeAna.id },
      { diaSemana: 1, minutoInicio: 510, actividadId: claseDeAna.id },
    ];
    await como(app, ana).put('/horario/franjas').send({ franjas }).expect(200);
    const res = await como(app, ana).get('/horario').expect(200);
    // Si no se dice la base, es la A (0)
    expect(res.body.franjas).toEqual(franjas.map((x) => ({ base: 0, ...x })));
  });

  it('volver a guardar sustituye la semana anterior', async () => {
    const franjas = [
      { diaSemana: 3, minutoInicio: 600, actividadId: claseDeAna.id },
    ];
    await como(app, ana).put('/horario/franjas').send({ franjas }).expect(200);
    const res = await como(app, ana).get('/horario').expect(200);
    // Si no se dice la base, es la A (0)
    expect(res.body.franjas).toEqual(franjas.map((x) => ({ base: 0, ...x })));
  });

  describe('privacidad', () => {
    it('Bea no ve nada del horario de Ana', async () => {
      const res = await como(app, bea).get('/horario').expect(200);
      expect(res.body).toEqual({
        actividades: [],
        franjas: [],
        cambios: [],
        disponibilidad: TODO_EL_DIA,
        rotacion: SIN_ROTACION,
      });
    });

    it('Bea no puede cambiar la actividad de Ana', () =>
      como(app, bea)
        .patch(`/horario/actividades/${claseDeAna.id}`)
        .send({ nombre: 'Hackeada' })
        .expect(404));

    it('Bea no puede borrar la actividad de Ana', () =>
      como(app, bea)
        .delete(`/horario/actividades/${claseDeAna.id}`)
        .expect(404));

    it('Bea no puede usar la actividad de Ana en su horario', () =>
      como(app, bea)
        .put('/horario/franjas')
        .send({
          franjas: [
            { diaSemana: 1, minutoInicio: 480, actividadId: claseDeAna.id },
          ],
        })
        .expect(400));

    it('nada de lo anterior ha cambiado el horario de Ana', async () => {
      const res = await como(app, ana).get('/horario').expect(200);
      expect(res.body.actividades[0].nombre).toBe('Clase');
      expect(res.body.franjas).toHaveLength(1);
    });
  });

  describe('validación de los datos', () => {
    const guardar = (franja: object) =>
      como(app, ana)
        .put('/horario/franjas')
        .send({ franjas: [{ actividadId: claseDeAna.id, ...franja }] });

    it('rechaza un día que no existe', () =>
      guardar({ diaSemana: 8, minutoInicio: 480 }).expect(400));

    it('rechaza una hora antes de las 8:00', () =>
      guardar({ diaSemana: 1, minutoInicio: 450 }).expect(400));

    it('rechaza una hora que no es en punto ni y media', () =>
      guardar({ diaSemana: 1, minutoInicio: 485 }).expect(400));

    it('rechaza franjas repetidas', () =>
      como(app, ana)
        .put('/horario/franjas')
        .send({
          franjas: [1, 2].map(() => ({
            diaSemana: 1,
            minutoInicio: 480,
            actividadId: claseDeAna.id,
          })),
        })
        .expect(400));

    it('rechaza campos que no esperamos', () =>
      como(app, ana)
        .post('/horario/actividades')
        .send({ nombre: 'Gym', color: '#FFD6CC', usuariaId: bea.id })
        .expect(400));

    it('rechaza un color que no es hexadecimal', async () => {
      const res = await como(app, ana)
        .post('/horario/actividades')
        .send({ nombre: 'Gym', color: 'rojo' })
        .expect(400);
      expect(res.body.message).toContain(
        'El color debe ser un código como #DDF4EF',
      );
    });

    it('rechaza un nombre vacío', () =>
      como(app, ana)
        .post('/horario/actividades')
        .send({ nombre: '   ', color: '#FFD6CC' })
        .expect(400));
  });

  it('al borrar una actividad se borran sus franjas', async () => {
    await como(app, ana)
      .delete(`/horario/actividades/${claseDeAna.id}`)
      .expect(204);
    const res = await como(app, ana).get('/horario').expect(200);
    expect(res.body).toEqual({
      actividades: [],
      franjas: [],
      cambios: [],
      disponibilidad: TODO_EL_DIA,
      rotacion: SIN_ROTACION,
    });
  });
});
