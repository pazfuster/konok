import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AvisosService } from '../src/avisos/avisos.service';
import { Grupo } from '../src/grupos/grupo.entity';
import { Usuaria } from '../src/usuarias/usuaria.entity';
import { borrarUsuarias, como, crearApp, crearUsuaria } from './utilidades';

type Res = { body: Record<string, any> };

// Un vínculo con una sola persona es un grupo con un máximo de 2
describe('Personas: vínculos de dos (e2e)', () => {
  let app: INestApplication<App>;
  let ana: Usuaria; // invita
  let laura: Usuaria; // acepta
  let carla: Usuaria; // intenta colarse
  let id: string;
  let codigo: string;

  // Lo que ve cada una de este vínculo en su pantalla de Inicio
  const loQueVe = async (usuaria: Usuaria) => {
    const res: Res = await como(app, usuaria).get('/grupos').expect(200);
    return res.body.find((g: { id: string }) => g.id === id);
  };

  beforeAll(async () => {
    app = await crearApp();
    [ana, laura, carla] = await Promise.all(
      ['Ana', 'Laura', 'Carla'].map((n) => crearUsuaria(app, n)),
    );
    const res: Res = await como(app, ana)
      .post('/grupos')
      .send({ nombre: 'Lau', duracion: '1m', maxPersonas: 2 })
      .expect(201);
    id = res.body.id;
    const inv: Res = await como(app, ana).post(`/grupos/${id}/invitaciones`);
    codigo = inv.body.enlace.split('/unirse/')[1];
  });

  afterAll(async () => {
    await borrarUsuarias(app, [ana, laura, carla]);
    await app?.close();
  });

  it('antes de que entre, se ve el nombre que escribió Ana', async () => {
    expect(await loQueVe(ana)).toMatchObject({
      nombre: 'Lau',
      esPersona: true,
      sinCuenta: false,
      numMiembros: 1,
    });
  });

  it('cuando entra, cada una ve el nombre de la otra', async () => {
    await como(app, laura).post(`/invitaciones/${codigo}/unirse`).expect(201);
    expect((await loQueVe(ana)).nombre).toBe('Laura');
    expect((await loQueVe(laura)).nombre).toBe('Ana');
    const detalle: Res = await como(app, laura).get(`/grupos/${id}`);
    expect(detalle.body.nombre).toBe('Ana');
  });

  it('nunca se devuelve el email de la otra', async () => {
    const lista = JSON.stringify(await loQueVe(ana));
    const detalle = await como(app, ana).get(`/grupos/${id}`);
    expect(lista).not.toContain(laura.email);
    expect(detalle.text).not.toContain(laura.email);
  });

  it('una tercera persona no puede entrar ni verlo', async () => {
    await como(app, carla).post(`/invitaciones/${codigo}/unirse`).expect(409);
    await como(app, carla).get(`/grupos/${id}`).expect(404);
  });

  it('los avisos hablan de la persona, no de un grupo', async () => {
    const enDosDias = new Date(Date.now() + 2 * 864e5);
    await app
      .get(DataSource)
      .getRepository(Grupo)
      .update(id, { caducaEn: enDosDias });
    await app.get(AvisosService).avisosDiarios();

    const textos = async (u: Usuaria) => {
      const res = await como(app, u).get('/avisos').expect(200);
      return (res.body as { texto: string }[]).map((a) => a.texto);
    };
    expect(await textos(ana)).toEqual(
      expect.arrayContaining([
        'Laura ha aceptado tu invitación',
        'Tu vínculo con Laura caduca pronto',
      ]),
    );
    expect(await textos(laura)).toContain('Tu vínculo con Ana caduca pronto');
  });

  it('si la otra entró sin cuenta, se indica', async () => {
    await app
      .get(DataSource)
      .getRepository(Usuaria)
      .update(laura.id, { email: null });
    expect((await loQueVe(ana)).sinCuenta).toBe(true);
    expect((await loQueVe(laura)).sinCuenta).toBe(false);
  });

  it('un grupo de más de dos no es una persona', async () => {
    const res: Res = await como(app, ana)
      .post('/grupos')
      .send({ nombre: 'Amigas', duracion: '1m', maxPersonas: 3 })
      .expect(201);
    expect(res.body).toMatchObject({ nombre: 'Amigas', esPersona: false });
  });
});
