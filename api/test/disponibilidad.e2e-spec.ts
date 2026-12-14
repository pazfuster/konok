import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { Aviso, TipoAviso } from '../src/avisos/aviso.entity';
import { lunesDeLaSemana, sumarDias } from '../src/huecos/calcular-huecos';
import { ahoraEnMadrid } from '../src/huecos/zona-horaria';
import { Usuaria } from '../src/usuarias/usuaria.entity';
import { borrarUsuarias, como, crearApp, crearUsuaria } from './utilidades';

type Res = { body: any };
type Hueco = { inicio: number; fin: number };

describe('Semanas concretas, disponibilidad, colores y renovar (e2e)', () => {
  let app: INestApplication<App>;
  let ana: Usuaria;
  let bea: Usuaria;
  let carla: Usuaria;
  let grupoId: string;
  let clase: string; // actividad de Ana
  let deBea: string; // actividad de Bea

  const LUNES = sumarDias(lunesDeLaSemana(ahoraEnMadrid().fecha), 7);

  // Huecos del lunes de la semana que viene, vistos por una usuaria
  async function huecosDelLunes(u: Usuaria) {
    const res: Res = await como(app, u)
      .get(`/grupos/${grupoId}/huecos`)
      .expect(200);
    return {
      enPausa: res.body.enPausa as boolean,
      huecos: res.body.semanas[1].dias[0].huecos as Hueco[],
    };
  }

  const cambiarSemana = (u: Usuaria, lunes: string, cambios: object[]) =>
    como(app, u).put(`/horario/semanas/${lunes}`).send({ cambios });

  beforeAll(async () => {
    app = await crearApp();
    [ana, bea, carla] = await Promise.all(
      ['Ana', 'Bea', 'Carla'].map((n) => crearUsuaria(app, n)),
    );
    const grupo: Res = await como(app, ana)
      .post('/grupos')
      .send({ nombre: 'Amigas', duracion: '1m', maxPersonas: 5 })
      .expect(201);
    grupoId = grupo.body.id;
    const inv: Res = await como(app, ana)
      .post(`/grupos/${grupoId}/invitaciones`)
      .expect(201);
    await como(app, bea)
      .post(`/invitaciones/${inv.body.enlace.split('/unirse/')[1]}/unirse`)
      .expect(201);

    const actividad = async (u: Usuaria) =>
      (
        (await como(app, u)
          .post('/horario/actividades')
          .send({ nombre: 'Clase', color: '#DDF4EF' })
          .expect(201)) as Res
      ).body.id as string;
    clase = await actividad(ana);
    deBea = await actividad(bea);
    // Semana tipo de Ana: los lunes ocupada de 8:00 a 10:00
    await como(app, ana)
      .put('/horario/franjas')
      .send({
        franjas: [480, 510, 540, 570].map((m) => ({
          diaSemana: 1,
          minutoInicio: m,
          actividadId: clase,
        })),
      })
      .expect(200);
  });

  afterAll(async () => {
    await borrarUsuarias(app, [ana, bea, carla]);
    await app?.close();
  });

  describe('solo esta semana', () => {
    it('libera y ocupa medias horas solo ese lunes', async () => {
      const res: Res = await cambiarSemana(ana, LUNES, [
        { fecha: LUNES, minutoInicio: 480, actividadId: null }, // libre
        { fecha: LUNES, minutoInicio: 1200, actividadId: clase }, // ocupada
      ]).expect(200);
      expect(res.body.cambios).toHaveLength(2);
      // la semana tipo no cambia
      expect(res.body.franjas).toHaveLength(4);

      expect((await huecosDelLunes(bea)).huecos).toEqual([
        { inicio: 480, fin: 510 },
        { inicio: 600, fin: 1200 },
        { inicio: 1230, fin: 1440 },
      ]);
    });

    it('guardar otra vez la semana sustituye los cambios', async () => {
      await cambiarSemana(ana, LUNES, []).expect(200);
      expect((await huecosDelLunes(bea)).huecos).toEqual([
        { inicio: 600, fin: 1440 },
      ]);
    });

    it('rechaza semanas que no empiezan en lunes o están muy lejos', async () => {
      await cambiarSemana(ana, sumarDias(LUNES, 1), []).expect(400);
      await cambiarSemana(ana, sumarDias(LUNES, 28), []).expect(400);
      await cambiarSemana(ana, 'no-es-fecha', []).expect(400);
    });

    it('rechaza cambios de otra semana o con actividades ajenas', async () => {
      await cambiarSemana(ana, LUNES, [
        { fecha: sumarDias(LUNES, 7), minutoInicio: 600, actividadId: null },
      ]).expect(400);
      await cambiarSemana(ana, LUNES, [
        { fecha: LUNES, minutoInicio: 600, actividadId: deBea },
      ]).expect(400);
    });
  });

  describe('disponibilidad', () => {
    it('fuera de "Disponible para quedar" no aparece libre', async () => {
      const res: Res = await como(app, bea)
        .patch('/horario/disponibilidad')
        .send({ desde: 1080 })
        .expect(200);
      expect(res.body.disponibilidad).toEqual({
        desde: 1080,
        hasta: 1440,
        pausada: false,
      });
      expect((await huecosDelLunes(ana)).huecos).toEqual([
        { inicio: 1080, fin: 1440 },
      ]);
    });

    it('rechaza una franja al revés', async () => {
      await como(app, bea)
        .patch('/horario/disponibilidad')
        .send({ hasta: 1080 })
        .expect(400);
    });

    it('en pausa no hay huecos, y solo ella sabe que es por su pausa', async () => {
      await como(app, bea)
        .patch('/horario/disponibilidad')
        .send({ pausada: true, desde: 480 })
        .expect(200);
      expect(await huecosDelLunes(bea)).toEqual({ enPausa: true, huecos: [] });
      expect(await huecosDelLunes(ana)).toEqual({ enPausa: false, huecos: [] });

      await como(app, bea)
        .patch('/horario/disponibilidad')
        .send({ pausada: false })
        .expect(200);
      expect((await huecosDelLunes(ana)).huecos).toHaveLength(1);
    });
  });

  describe('color propio', () => {
    it('cada una ve el grupo con su color, sin cambiarlo a las demás', async () => {
      await como(app, bea)
        .put(`/grupos/${grupoId}/mi-color`)
        .send({ color: '#FBD9E7' })
        .expect(200);
      const colorDe = async (u: Usuaria) =>
        (
          ((await como(app, u).get('/grupos').expect(200)) as Res).body as {
            color: string;
          }[]
        )[0].color;
      expect(await colorDe(bea)).toBe('#FBD9E7');
      expect(await colorDe(ana)).not.toBe('#FBD9E7');
    });

    it('rechaza colores mal escritos y grupos ajenos', async () => {
      await como(app, bea)
        .put(`/grupos/${grupoId}/mi-color`)
        .send({ color: 'rosa' })
        .expect(400);
      await como(app, carla)
        .put(`/grupos/${grupoId}/mi-color`)
        .send({ color: '#FBD9E7' })
        .expect(404);
    });
  });

  describe('renovar', () => {
    it('solo la creadora puede renovar', async () => {
      await como(app, bea)
        .post(`/grupos/${grupoId}/renovar`)
        .send({ duracion: '1a' })
        .expect(403);
    });

    it('alarga el grupo y borra los avisos de "caduca pronto"', async () => {
      const avisos = app.get(DataSource).getRepository(Aviso);
      await avisos.insert({
        usuariaId: bea.id,
        tipo: TipoAviso.CADUCA,
        texto: 'Amigas caduca pronto',
        detalle: '-',
        grupoId,
      });
      const res: Res = await como(app, ana)
        .post(`/grupos/${grupoId}/renovar`)
        .send({ duracion: '1a' })
        .expect(200);
      const dias =
        (new Date(res.body.caducaEn).getTime() - Date.now()) / 86_400_000;
      expect(dias).toBeGreaterThan(360);
      expect(await avisos.countBy({ grupoId, tipo: TipoAviso.CADUCA })).toBe(0);
    });
  });
});
