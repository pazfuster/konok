import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import { Usuaria } from '../src/usuarias/usuaria.entity';
import { borrarUsuarias, como, crearApp, crearUsuaria } from './utilidades';

type Res = { body: any };
type Hueco = { inicio: number; fin: number };

// Horario rotativo: varias semanas base (A, B...) que se van turnando
describe('Horario rotativo (e2e)', () => {
  let app: INestApplication<App>;
  let ana: Usuaria;
  let grupoId: string;
  let clase: string;

  const rotar = (numBases: number, baseEstaSemana: number) =>
    como(app, ana)
      .patch('/horario/rotacion')
      .send({ numBases, baseEstaSemana });

  // ¿Está libre Ana el lunes de la semana s (0 = esta) a esa hora?
  async function libreElLunes(semana: number, minuto: number) {
    const res: Res = await como(app, ana)
      .get(`/grupos/${grupoId}/huecos`)
      .expect(200);
    const huecos: Hueco[] = res.body.semanas[semana].dias[0].huecos;
    return huecos.some((h) => h.inicio <= minuto && h.fin > minuto);
  }

  beforeAll(async () => {
    app = await crearApp();
    ana = await crearUsuaria(app, 'Ana');
    const grupo: Res = await como(app, ana)
      .post('/grupos')
      .send({ nombre: 'Solo yo', duracion: '1m', maxPersonas: 3 })
      .expect(201);
    grupoId = grupo.body.id;
    const act: Res = await como(app, ana)
      .post('/horario/actividades')
      .send({ nombre: 'Turno', color: '#DDF4EF' })
      .expect(201);
    clase = act.body.id;
  });

  afterAll(async () => {
    await borrarUsuarias(app, [ana]);
    await app?.close();
  });

  it('al principio no rota: una sola semana base', async () => {
    const res: Res = await como(app, ana).get('/horario').expect(200);
    expect(res.body.rotacion).toEqual({ numBases: 1, baseEstaSemana: 0 });
  });

  it('no deja pintar en una base que no tiene', async () => {
    await como(app, ana)
      .put('/horario/franjas')
      .send({
        franjas: [
          { base: 1, diaSemana: 1, minutoInicio: 600, actividadId: clase },
        ],
      })
      .expect(400);
  });

  it('valida la rotación', async () => {
    await rotar(2, 2).expect(400); // con 2 bases no hay C
    await rotar(5, 0).expect(400); // como mucho 4 (A, B, C, D)
    await rotar(0, 0).expect(400);
  });

  it('con dos bases (esta semana la B) alterna los lunes', async () => {
    const res: Res = await rotar(2, 1).expect(200);
    expect(res.body.rotacion).toEqual({ numBases: 2, baseEstaSemana: 1 });

    // A: lunes a las 10:00 ocupada. B: lunes a las 12:00 ocupada.
    await como(app, ana)
      .put('/horario/franjas')
      .send({
        franjas: [
          { base: 0, diaSemana: 1, minutoInicio: 600, actividadId: clase },
          { base: 1, diaSemana: 1, minutoInicio: 720, actividadId: clase },
        ],
      })
      .expect(200);

    // Semana que viene: toca la A
    expect(await libreElLunes(1, 600)).toBe(false);
    expect(await libreElLunes(1, 720)).toBe(true);
    // Dentro de dos: toca la B
    expect(await libreElLunes(2, 600)).toBe(true);
    expect(await libreElLunes(2, 720)).toBe(false);
  });

  it('decir que esta semana es la A cambia el turno', async () => {
    await rotar(2, 0).expect(200);
    expect(await libreElLunes(1, 720)).toBe(false); // ahora la siguiente es la B
    expect(await libreElLunes(2, 600)).toBe(false); // y luego la A
  });

  it('al quitar bases se borra lo pintado en ellas', async () => {
    const res: Res = await rotar(1, 0).expect(200);
    expect(res.body.franjas).toEqual([
      { base: 0, diaSemana: 1, minutoInicio: 600, actividadId: clase },
    ]);
  });
});
