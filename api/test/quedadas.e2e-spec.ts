import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { lunesDeLaSemana, sumarDias } from '../src/huecos/calcular-huecos';
import { ahoraEnMadrid } from '../src/huecos/zona-horaria';
import { Quedada } from '../src/quedadas/quedada.entity';
import { Usuaria } from '../src/usuarias/usuaria.entity';
import { borrarUsuarias, como, crearApp, crearUsuaria } from './utilidades';

type Res = { body: Record<string, any> };
type Dia = { fecha: string; huecos: { inicio: number; fin: number }[] };

describe('Quedadas (e2e)', () => {
  let app: INestApplication<App>;
  let ana: Usuaria;
  let bea: Usuaria;
  let carla: Usuaria;
  let amigas: string; // grupo de Ana y Bea
  let gym: string; // grupo de Bea y Carla, sin Ana
  let quedadaId: string;

  // El lunes de la semana que viene: siempre en el futuro
  const LUNES = sumarDias(lunesDeLaSemana(ahoraEnMadrid().fecha), 7);

  async function crearGrupo(creadora: Usuaria, nombre: string, otra: Usuaria) {
    const grupo: Res = await como(app, creadora)
      .post('/grupos')
      .send({ nombre, duracion: '1m', maxPersonas: 5 })
      .expect(201);
    const inv: Res = await como(app, creadora)
      .post(`/grupos/${grupo.body.id}/invitaciones`)
      .expect(201);
    await como(app, otra)
      .post(`/invitaciones/${inv.body.enlace.split('/unirse/')[1]}/unirse`)
      .expect(201);
    return grupo.body.id as string;
  }

  async function huecosDelLunes(usuaria: Usuaria, grupoId: string) {
    const res: Res = await como(app, usuaria)
      .get(`/grupos/${grupoId}/huecos`)
      .expect(200);
    return (res.body.semanas[1].dias as Dia[]).find((d) => d.fecha === LUNES)!
      .huecos;
  }

  const proponer = (usuaria: Usuaria, grupoId: string, datos: object) =>
    como(app, usuaria)
      .post(`/grupos/${grupoId}/quedadas`)
      .send({
        fecha: LUNES,
        minutoInicio: 1080,
        duracionMinutos: 120,
        ...datos,
      });

  const responder = (usuaria: Usuaria, id: string, valor: string) =>
    como(app, usuaria).put(`/quedadas/${id}/respuesta`).send({ valor });

  beforeAll(async () => {
    app = await crearApp();
    [ana, bea, carla] = await Promise.all(
      ['Ana', 'Bea', 'Carla'].map((n) => crearUsuaria(app, n)),
    );
    amigas = await crearGrupo(ana, 'Amigas', bea);
    gym = await crearGrupo(bea, 'Gym', carla);

    // Ana tiene clase los lunes de 8:00 a 10:00
    const clase: Res = await como(app, ana)
      .post('/horario/actividades')
      .send({ nombre: 'Clase', color: '#DDF4EF' });
    await como(app, ana)
      .put('/horario/franjas')
      .send({
        franjas: [480, 510, 540, 570].map((m) => ({
          diaSemana: 1,
          minutoInicio: m,
          actividadId: clase.body.id,
        })),
      })
      .expect(200);
  });

  afterAll(async () => {
    await borrarUsuarias(app, [ana, bea, carla]);
    await app?.close();
  });

  describe('proponer', () => {
    it('Ana propone una quedada el lunes de 18:00 a 20:00 y ella cuenta como "Voy"', async () => {
      const res: Res = await proponer(ana, amigas, {
        lugar: ' Café Central ',
      }).expect(201);
      quedadaId = res.body.id;
      expect(res.body).toEqual({
        id: expect.any(String),
        grupo: { id: amigas, nombre: 'Amigas', color: expect.any(String) },
        fecha: LUNES,
        minutoInicio: 1080,
        duracionMinutos: 120,
        lugar: 'Café Central',
        propuestaPor: 'Ana',
        soyProponente: true,
        miRespuesta: 'voy',
        van: ['Ana'],
        noPueden: [],
        personas: [
          { nombre: 'Ana', soyYo: true, respuesta: 'voy' },
          { nombre: 'Bea', soyYo: false, respuesta: null }, // aún no contesta
        ],
        sale: false, // con una sola persona todavía no sale
        empezada: false,
      });
    });

    it('no se puede proponer donde alguien está ocupada', async () => {
      const res: Res = await proponer(bea, amigas, {
        minutoInicio: 540, // 9:00, Ana tiene clase
        duracionMinutos: 60,
      }).expect(400);
      expect(res.body.message).toBe('No es un hueco en el que podáis todas');
    });

    it('no se puede proponer en una hora que ya ha pasado', () =>
      proponer(ana, amigas, {
        fecha: sumarDias(ahoraEnMadrid().fecha, -1),
      }).expect(400));

    it('no se puede proponer más allá de las 4 semanas', () =>
      proponer(ana, amigas, { fecha: sumarDias(LUNES, 28) }).expect(400));

    it.each([
      [
        'termina después de las 24:00',
        { minutoInicio: 1380, duracionMinutos: 90 },
      ],
      ['dura menos de media hora', { duracionMinutos: 0 }],
      ['es una fecha que no existe', { fecha: '2027-02-30' }],
      ['tiene campos de más', { proponenteId: 'x' }],
    ])('rechaza una quedada que %s', (_caso, datos) =>
      proponer(ana, amigas, datos).expect(400),
    );

    it('Carla, que no es del grupo, no puede proponer (404)', () =>
      proponer(carla, amigas, {}).expect(404));
  });

  describe('responder', () => {
    it('cuando Bea dice "Voy", la quedada sale', async () => {
      const res: Res = await responder(bea, quedadaId, 'voy').expect(200);
      expect(res.body.van).toEqual(['Ana', 'Bea']);
      expect(res.body.sale).toBe(true);
    });

    it('esa franja se bloquea para Bea también en su otro grupo', async () => {
      expect(await huecosDelLunes(carla, gym)).toEqual([
        { inicio: 480, fin: 1080 },
        { inicio: 1200, fin: 1440 },
      ]);
    });

    it('Bea no puede decir "Voy" a otra quedada a la misma hora', async () => {
      // Carla propone en el grupo Gym antes de que Bea lo bloquee... no puede:
      // la franja ya no es un hueco del grupo
      await proponer(carla, gym, {
        minutoInicio: 1110,
        duracionMinutos: 60,
      }).expect(400);
      // Pero si la quedada ya existía, Bea no puede ir a las dos
      const otra = await app.get(DataSource).getRepository(Quedada).save({
        fecha: LUNES,
        minutoInicio: 1140,
        duracionMinutos: 60,
        grupoId: gym,
        proponenteId: carla.id,
      });
      await responder(bea, otra.id, 'voy').expect(409);
      await app.get(DataSource).getRepository(Quedada).delete(otra.id);
    });

    it('si Bea cambia a "No puedo", la franja se libera en su otro grupo', async () => {
      const res: Res = await responder(bea, quedadaId, 'no_puedo').expect(200);
      expect(res.body.sale).toBe(false);
      expect(res.body.noPueden).toEqual(['Bea']);
      expect(await huecosDelLunes(carla, gym)).toEqual([
        { inicio: 480, fin: 1440 },
      ]);
    });

    it('pero sigue bloqueada en Amigas, porque Ana va', async () => {
      expect(await huecosDelLunes(bea, amigas)).toEqual([
        { inicio: 600, fin: 1080 },
        { inicio: 1200, fin: 1440 },
      ]);
    });

    it('quien la propuso no puede responder: puede cancelarla', () =>
      responder(ana, quedadaId, 'no_puedo').expect(400));

    it('rechaza una respuesta que no es voy ni no_puedo', () =>
      responder(bea, quedadaId, 'quizas').expect(400));

    it('Carla, que no es del grupo, no puede responder ni cancelar (404)', async () => {
      await responder(carla, quedadaId, 'voy').expect(404);
      await como(app, carla).delete(`/quedadas/${quedadaId}`).expect(404);
    });

    it('Bea no puede cancelar la quedada de Ana (403)', () =>
      como(app, bea).delete(`/quedadas/${quedadaId}`).expect(403));
  });

  describe('detalle y lugar', () => {
    it('una miembro ve el detalle con todas las personas del grupo', async () => {
      const res: Res = await como(app, bea)
        .get(`/quedadas/${quedadaId}`)
        .expect(200);
      expect(
        res.body.personas.map((p: { nombre: string }) => p.nombre),
      ).toEqual(['Ana', 'Bea']);
    });

    it('quien no es del grupo no la ve (404)', () =>
      como(app, carla).get(`/quedadas/${quedadaId}`).expect(404));

    it('solo quien la propuso cambia el lugar', async () => {
      await como(app, bea)
        .patch(`/quedadas/${quedadaId}`)
        .send({ lugar: 'Otro sitio' })
        .expect(403);
      const res: Res = await como(app, ana)
        .patch(`/quedadas/${quedadaId}`)
        .send({ lugar: ' Parque ' })
        .expect(200);
      expect(res.body.lugar).toBe('Parque');
    });

    it('un lugar vacío lo quita', async () => {
      const res: Res = await como(app, ana)
        .patch(`/quedadas/${quedadaId}`)
        .send({ lugar: '' })
        .expect(200);
      expect(res.body.lugar).toBeNull();
    });
  });

  describe('pestaña Quedadas', () => {
    it('separa pendientes, próximas y pasadas', async () => {
      const nueva: Res = await proponer(bea, amigas, {
        minutoInicio: 720,
        duracionMinutos: 60,
      }).expect(201);
      const repo = app.get(DataSource).getRepository(Quedada);
      const pasada = await repo.save({
        fecha: sumarDias(ahoraEnMadrid().fecha, -10),
        minutoInicio: 600,
        duracionMinutos: 60,
        grupoId: amigas,
        proponenteId: bea.id,
      });
      const antigua = await repo.save({
        fecha: sumarDias(ahoraEnMadrid().fecha, -100), // más de 3 meses
        minutoInicio: 600,
        duracionMinutos: 60,
        grupoId: amigas,
        proponenteId: bea.id,
      });

      const res: Res = await como(app, ana).get('/quedadas').expect(200);
      const ids = (lista: { id: string }[]) => lista.map((q) => q.id);
      expect(ids(res.body.pendientes)).toEqual([nueva.body.id]);
      expect(ids(res.body.proximas)).toEqual([quedadaId]);
      expect(ids(res.body.pasadas)).toEqual([pasada.id]);
      expect(ids(res.body.pasadas)).not.toContain(antigua.id);
      // la lista trae a todas las personas del grupo, no solo a Ana
      expect(res.body.proximas[0].personas).toHaveLength(2);
    });

    it('Carla no ve ninguna quedada de Amigas', async () => {
      const res: Res = await como(app, carla).get('/quedadas').expect(200);
      expect(res.body).toEqual({ pendientes: [], proximas: [], pasadas: [] });
    });

    it('lista las quedadas de un grupo solo para sus miembros', async () => {
      const res: Res = await como(app, bea)
        .get(`/grupos/${amigas}/quedadas`)
        .expect(200);
      expect(res.body.map((q: { id: string }) => q.id)).toContain(quedadaId);
      await como(app, carla).get(`/grupos/${amigas}/quedadas`).expect(404);
    });
  });

  describe('salir y cancelar', () => {
    it('al salir de un grupo se borran sus respuestas y sus quedadas en él', async () => {
      await responder(bea, quedadaId, 'voy').expect(200);
      await como(app, bea).delete(`/grupos/${amigas}/miembros/yo`).expect(204);

      const res: Res = await como(app, ana).get('/quedadas').expect(200);
      const todas = [
        ...res.body.pendientes,
        ...res.body.proximas,
        ...res.body.pasadas,
      ];
      // ya no queda ninguna quedada propuesta por Bea
      expect(
        todas.every((q: { propuestaPor: string }) => q.propuestaPor !== 'Bea'),
      ).toBe(true);
      // y Bea ya no va a la de Ana
      const deAna = todas.find((q: { id: string }) => q.id === quedadaId);
      expect(deAna.van).toEqual(['Ana']);
    });

    it('quien la propuso la cancela y desaparece', async () => {
      await como(app, ana).delete(`/quedadas/${quedadaId}`).expect(204);
      const res: Res = await como(app, ana).get('/quedadas').expect(200);
      expect(res.body.proximas).toEqual([]);
      expect(await huecosDelLunes(ana, amigas)).toEqual([
        { inicio: 600, fin: 1440 },
      ]);
    });
  });
});
