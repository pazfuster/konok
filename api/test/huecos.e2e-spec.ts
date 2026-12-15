import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import { Usuaria } from '../src/usuarias/usuaria.entity';
import { borrarUsuarias, como, crearApp, crearUsuaria } from './utilidades';

type Res = { body: Record<string, any>; text: string };
type Dia = { fecha: string; diaSemana: number; huecos: object[] };

describe('Huecos (e2e)', () => {
  let app: INestApplication<App>;
  let ana: Usuaria;
  let bea: Usuaria;
  let carla: Usuaria; // no es del grupo
  let grupoId: string;
  let actividadDeAna: { id: string };

  // Pone la semana base de una usuaria: el lunes, de "desde" a "hasta"
  async function ocuparLunes(
    usuaria: Usuaria,
    nombre: string,
    desde: number,
    hasta: number,
  ) {
    const res: Res = await como(app, usuaria)
      .post('/horario/actividades')
      .send({ nombre, color: '#FFE1D6' })
      .expect(201);
    const franjas = [];
    for (let m = desde; m < hasta; m += 30) {
      franjas.push({ diaSemana: 1, minutoInicio: m, actividadId: res.body.id });
    }
    await como(app, usuaria)
      .put('/horario/franjas')
      .send({ franjas })
      .expect(200);
    return res.body as { id: string };
  }

  // Los huecos del lunes de la semana que viene (siempre en el futuro)
  async function lunesQueViene(usuaria: Usuaria, query = '') {
    const res: Res = await como(app, usuaria)
      .get(`/grupos/${grupoId}/huecos${query}`)
      .expect(200);
    return (res.body.semanas[1].dias as Dia[])[0].huecos;
  }

  beforeAll(async () => {
    app = await crearApp();
    [ana, bea, carla] = await Promise.all(
      ['Ana', 'Bea', 'Carla'].map((n) => crearUsuaria(app, n)),
    );
    const grupo: Res = await como(app, ana)
      .post('/grupos')
      .send({ nombre: 'Huecos', duracion: '1m', maxPersonas: 5 })
      .expect(201);
    grupoId = grupo.body.id;
    const invitacion: Res = await como(app, ana)
      .post(`/grupos/${grupoId}/invitaciones`)
      .expect(201);
    const codigo = invitacion.body.enlace.split('/unirse/')[1];
    await como(app, bea).post(`/invitaciones/${codigo}/unirse`).expect(201);
  });

  afterAll(async () => {
    await borrarUsuarias(app, [ana, bea, carla]);
    await app?.close();
  });

  it('devuelve 4 semanas de 7 días', async () => {
    const res: Res = await como(app, ana)
      .get(`/grupos/${grupoId}/huecos`)
      .expect(200);
    expect(res.body.duracionMinima).toBe(30);
    expect(res.body.semanas).toHaveLength(4);
    for (const semana of res.body.semanas) {
      expect(semana.dias).toHaveLength(7);
    }
  });

  it('sin horarios, el lunes que viene está libre todo el día', async () => {
    expect(await lunesQueViene(ana)).toEqual([{ inicio: 480, fin: 1440 }]);
  });

  it('combina los horarios de todas sin decir de quién es cada franja', async () => {
    actividadDeAna = await ocuparLunes(ana, 'Médico secreto', 480, 600); // 8-10
    await ocuparLunes(bea, 'Trabajo', 720, 1200); // 12-20

    const huecos = await lunesQueViene(bea);
    expect(huecos).toEqual([
      { inicio: 600, fin: 720 }, // 10:00-12:00
      { inicio: 1200, fin: 1440 }, // 20:00-24:00
    ]);
  });

  it('en un grupo de 2 no dice dónde falta una (se sabría quién)', async () => {
    const res: Res = await como(app, ana)
      .get(`/grupos/${grupoId}/huecos`)
      .expect(200);
    expect(res.body.semanas[1].dias[0].faltaUna).toEqual([]);
  });

  it('la respuesta no contiene nada del horario de Ana', async () => {
    const res: Res = await como(app, bea)
      .get(`/grupos/${grupoId}/huecos`)
      .expect(200);
    expect(res.text).not.toContain('Médico secreto');
    expect(res.text).not.toContain(actividadDeAna.id);
    expect(res.text).not.toContain(ana.id);
    expect(res.text).not.toContain('actividad');
  });

  it('filtra por duración mínima', async () => {
    // El hueco de 10 a 12 dura 2 h: con 3 h ya no aparece
    expect(await lunesQueViene(ana, '?duracionMinima=180')).toEqual([
      { inicio: 1200, fin: 1440 },
    ]);
  });

  it('las horas que ya han pasado no tienen huecos', async () => {
    const res: Res = await como(app, ana).get(`/grupos/${grupoId}/huecos`);
    const hoy = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Madrid',
    }).format(new Date());
    const diasPasados = (res.body.semanas[0].dias as Dia[]).filter(
      (d) => d.fecha < hoy,
    );
    for (const dia of diasPasados) {
      expect(dia.huecos).toEqual([]);
    }
  });

  it('rechaza una duración mínima que no está en la lista', () =>
    como(app, ana)
      .get(`/grupos/${grupoId}/huecos?duracionMinima=45`)
      .expect(400));

  it('Carla, que no es del grupo, no puede ver sus huecos (404)', () =>
    como(app, carla).get(`/grupos/${grupoId}/huecos`).expect(404));
});
