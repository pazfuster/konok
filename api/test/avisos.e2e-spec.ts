import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AvisosService } from '../src/avisos/avisos.service';
import { Grupo } from '../src/grupos/grupo.entity';
import { lunesDeLaSemana, sumarDias } from '../src/huecos/calcular-huecos';
import { ahoraEnMadrid } from '../src/huecos/zona-horaria';
import { Usuaria } from '../src/usuarias/usuaria.entity';
import { borrarUsuarias, como, crearApp, crearUsuaria } from './utilidades';

type Aviso = {
  id: string;
  tipo: string;
  texto: string;
  enlace: string | null;
  leido: boolean;
};
type Res = { body: any };

describe('Avisos (e2e)', () => {
  let app: INestApplication<App>;
  let ana: Usuaria;
  let bea: Usuaria;
  let carla: Usuaria;
  let grupoId: string;
  let quedadaId: string;

  const LUNES = sumarDias(lunesDeLaSemana(ahoraEnMadrid().fecha), 7);
  const DIA = 24 * 3600 * 1000;

  const avisosDe = async (u: Usuaria) =>
    ((await como(app, u).get('/avisos').expect(200)) as Res).body as Aviso[];

  beforeAll(async () => {
    app = await crearApp();
    [ana, bea, carla] = await Promise.all(
      ['Ana', 'Bea', 'Carla'].map((n) => crearUsuaria(app, n)),
    );
    // Ana crea un grupo y Bea entra con el enlace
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
  });

  afterAll(async () => {
    await borrarUsuarias(app, [ana, bea, carla]);
    await app?.close();
  });

  it('la creadora recibe un aviso cuando alguien entra en su grupo', async () => {
    const [aviso] = await avisosDe(ana);
    expect(aviso).toMatchObject({
      tipo: 'nueva_miembro',
      texto: 'Bea ha entrado en Amigas',
      enlace: `/inicio/grupos/${grupoId}`,
      leido: false,
    });
  });

  it('al proponer, avisa al resto del grupo pero no a quien propone', async () => {
    const res: Res = await como(app, ana)
      .post(`/grupos/${grupoId}/quedadas`)
      .send({ fecha: LUNES, minutoInicio: 1080, duracionMinutos: 120 })
      .expect(201);
    quedadaId = res.body.id;

    const [aviso] = await avisosDe(bea);
    expect(aviso).toMatchObject({
      tipo: 'propuesta',
      texto: 'Ana te ha propuesto una quedada',
      enlace: `/quedadas/${quedadaId}`,
    });
    expect((await avisosDe(ana)).some((a) => a.tipo === 'propuesta')).toBe(
      false,
    );
  });

  it('cuando alguien dice "No puedo", avisa a quien la propuso (una sola vez)', async () => {
    const responder = (valor: string) =>
      como(app, bea)
        .put(`/quedadas/${quedadaId}/respuesta`)
        .send({ valor })
        .expect(200);
    await responder('no_puedo');
    await responder('no_puedo'); // repetir no crea otro aviso
    const deAna = (await avisosDe(ana)).filter((a) => a.tipo === 'no_puede');
    expect(deAna).toHaveLength(1);
    expect(deAna[0].texto).toBe('Bea no puede ir');
  });

  it('cuenta los no leídos y los marca como leídos', async () => {
    const total = async () =>
      ((await como(app, ana).get('/avisos/no-leidos').expect(200)) as Res).body
        .total as number;
    expect(await total()).toBe(2);

    const [primero] = await avisosDe(ana);
    await como(app, ana).put(`/avisos/${primero.id}/leido`).expect(204);
    expect(await total()).toBe(1);

    await como(app, ana).post('/avisos/leidos').expect(204);
    expect(await total()).toBe(0);
  });

  it('nadie puede marcar ni ver los avisos de otra persona', async () => {
    const [deBea] = await avisosDe(bea);
    await como(app, carla).put(`/avisos/${deBea.id}/leido`).expect(404);
    expect(await avisosDe(carla)).toEqual([]);
    expect((await avisosDe(bea))[0].leido).toBe(false);
  });

  it('con el ajuste desactivado no se crea el aviso', async () => {
    const res: Res = await como(app, bea)
      .patch('/avisos/preferencias')
      .send({ propuestas: false })
      .expect(200);
    expect(res.body).toEqual({
      propuestas: false,
      noPuede: true,
      nuevaMiembro: true,
      caducidad: true,
      revisar: true,
    });
    const antes = (await avisosDe(bea)).length;
    await como(app, ana).delete(`/quedadas/${quedadaId}`).expect(204);
    expect(await avisosDe(bea)).toHaveLength(antes); // sin aviso de cancelación
  });

  it('rechaza ajustes que no son sí o no', async () => {
    await como(app, bea)
      .patch('/avisos/preferencias')
      .send({ propuestas: 'quizá' })
      .expect(400);
  });

  it('cada día avisa de los grupos que caducan pronto, una sola vez', async () => {
    await app
      .get(DataSource)
      .getRepository(Grupo)
      .update(grupoId, { caducaEn: new Date(Date.now() + 3 * DIA) });
    const servicio = app.get(AvisosService);
    await servicio.avisosDiarios();
    await servicio.avisosDiarios(); // el segundo día no se repite

    for (const u of [ana, bea]) {
      const caduca = (await avisosDe(u)).filter((a) => a.tipo === 'caduca');
      expect(caduca).toHaveLength(1);
      expect(caduca[0].texto).toBe('Amigas caduca pronto');
    }
  });

  it('recuerda revisar el horario si hace más de un mes que no cambia', async () => {
    await app
      .get(DataSource)
      .getRepository(Usuaria)
      .update(carla.id, { horarioRevisadoEn: new Date(Date.now() - 40 * DIA) });
    await app.get(AvisosService).avisosDiarios();
    await app.get(AvisosService).avisosDiarios();

    const avisos = await avisosDe(carla);
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatchObject({ tipo: 'revisar', enlace: '/mi-horario' });
    // Ana acaba de crear su cuenta: a ella no
    expect((await avisosDe(ana)).some((a) => a.tipo === 'revisar')).toBe(false);
  });
});
