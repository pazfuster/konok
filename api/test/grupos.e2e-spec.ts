import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { Grupo } from '../src/grupos/grupo.entity';
import { Invitacion } from '../src/grupos/invitacion.entity';
import { Usuaria } from '../src/usuarias/usuaria.entity';
import { borrarUsuarias, como, crearApp, crearUsuaria } from './utilidades';

type Res = { body: Record<string, any> };

describe('Grupos e invitaciones (e2e)', () => {
  let app: INestApplication<App>;
  let ana: Usuaria; // creadora
  let bea: Usuaria; // se une con un enlace
  let carla: Usuaria; // no es de ningún grupo
  let grupoId: string;
  let enlace: string;
  let codigo: string;

  const yaCaducado = () => new Date(Date.now() - 60_000);

  beforeAll(async () => {
    app = await crearApp();
    [ana, bea, carla] = await Promise.all(
      ['Ana', 'Bea', 'Carla'].map((n) => crearUsuaria(app, n)),
    );
    const res: Res = await como(app, ana)
      .post('/grupos')
      .send({ nombre: ' Amigas ', duracion: '1m', maxPersonas: 3 })
      .expect(201);
    grupoId = res.body.id;
  });

  afterAll(async () => {
    await borrarUsuarias(app, [ana, bea, carla]);
    await app?.close();
  });

  describe('crear y ver grupos', () => {
    it('la creadora es el primer miembro', async () => {
      const res: Res = await como(app, ana).get('/grupos').expect(200);
      expect(res.body).toEqual([
        expect.objectContaining({
          id: grupoId,
          nombre: 'Amigas',
          numMiembros: 1,
          maxPersonas: 3,
          soyCreadora: true,
        }),
      ]);
    });

    it('caduca dentro de un mes', async () => {
      const res: Res = await como(app, ana).get(`/grupos/${grupoId}`);
      const dias = (new Date(res.body.caducaEn).getTime() - Date.now()) / 864e5;
      expect(dias).toBeGreaterThan(27);
      expect(dias).toBeLessThan(32);
    });

    it.each([
      ['una duración que no existe', { duracion: '2s' }],
      ['menos de 2 personas', { maxPersonas: 1 }],
      ['más de 30 personas', { maxPersonas: 31 }],
      ['un nombre vacío', { nombre: '  ' }],
    ])('rechaza %s', (_caso, cambio) =>
      como(app, ana)
        .post('/grupos')
        .send({ nombre: 'X', duracion: '1s', maxPersonas: 4, ...cambio })
        .expect(400),
    );
  });

  describe('invitaciones', () => {
    it('la creadora crea un enlace con un código largo y aleatorio', async () => {
      const res: Res = await como(app, ana)
        .post(`/grupos/${grupoId}/invitaciones`)
        .expect(201);
      enlace = res.body.enlace;
      codigo = enlace.split('/unirse/')[1];
      expect(enlace.startsWith('http://localhost:8100/unirse/')).toBe(true);
      expect(codigo).toMatch(/^[A-Za-z0-9_-]{43}$/);
    });

    it('dos enlaces nunca tienen el mismo código', async () => {
      const res: Res = await como(app, ana)
        .post(`/grupos/${grupoId}/invitaciones`)
        .expect(201);
      expect(res.body.enlace).not.toBe(enlace);
    });

    it('al abrir el enlace se ve el grupo, pero no los miembros', async () => {
      const res: Res = await como(app, bea)
        .get(`/invitaciones/${codigo}`)
        .expect(200);
      expect(res.body).toEqual({
        grupo: {
          nombre: 'Amigas',
          color: expect.any(String),
          creadora: 'Ana',
          numMiembros: 1,
          maxPersonas: 3,
        },
        yaSoyMiembro: false,
      });
    });

    it('Bea se une con el enlace', async () => {
      const res: Res = await como(app, bea)
        .post(`/invitaciones/${codigo}/unirse`)
        .expect(201);
      expect(res.body).toEqual({ grupoId });
      const detalle: Res = await como(app, bea).get(`/grupos/${grupoId}`);
      expect(detalle.body.miembros).toEqual([
        { nombre: 'Ana', esCreadora: true, soyYo: false },
        { nombre: 'Bea', esCreadora: false, soyYo: true },
      ]);
    });

    it('unirse dos veces no la duplica', async () => {
      await como(app, bea).post(`/invitaciones/${codigo}/unirse`).expect(201);
      const res: Res = await como(app, ana).get(`/grupos/${grupoId}`);
      expect(res.body.numMiembros).toBe(2);
    });

    it('un código inventado no sirve', () =>
      como(app, carla)
        .post(`/invitaciones/${'a'.repeat(43)}/unirse`)
        .expect(404));

    it('un enlace anulado ya no sirve', async () => {
      const nueva: Res = await como(app, ana)
        .post(`/grupos/${grupoId}/invitaciones`)
        .expect(201);
      await como(app, ana)
        .delete(`/grupos/${grupoId}/invitaciones/${nueva.body.id}`)
        .expect(204);
      const codigoAnulado = nueva.body.enlace.split('/unirse/')[1];
      await como(app, carla)
        .post(`/invitaciones/${codigoAnulado}/unirse`)
        .expect(404);
      const activas: Res = await como(app, ana)
        .get(`/grupos/${grupoId}/invitaciones`)
        .expect(200);
      expect(activas.body.map((i: { id: string }) => i.id)).not.toContain(
        nueva.body.id,
      );
    });

    it('un enlace caducado ya no sirve', async () => {
      const nueva: Res = await como(app, ana)
        .post(`/grupos/${grupoId}/invitaciones`)
        .expect(201);
      await app
        .get(DataSource)
        .getRepository(Invitacion)
        .update(nueva.body.id, { caducaEn: yaCaducado() });
      await como(app, carla)
        .get(`/invitaciones/${nueva.body.enlace.split('/unirse/')[1]}`)
        .expect(404);
    });

    it('no se puede entrar si el grupo está completo', async () => {
      await app
        .get(DataSource)
        .getRepository(Grupo)
        .update(grupoId, { maxPersonas: 2 });
      await como(app, carla).post(`/invitaciones/${codigo}/unirse`).expect(409);
      await app
        .get(DataSource)
        .getRepository(Grupo)
        .update(grupoId, { maxPersonas: 3 });
    });
  });

  describe('guards: quien no es miembro no ve nada', () => {
    it('Carla no ve el grupo en su lista', async () => {
      const res: Res = await como(app, carla).get('/grupos').expect(200);
      expect(res.body).toEqual([]);
    });

    it.each([
      ['ver el grupo', 'get', ''],
      ['ver sus invitaciones', 'get', '/invitaciones'],
      ['crear una invitación', 'post', '/invitaciones'],
      ['borrar el grupo', 'delete', ''],
    ] as const)('Carla no puede %s (404)', (_caso, metodo, ruta) =>
      como(app, carla)[metodo](`/grupos/${grupoId}${ruta}`).expect(404),
    );

    it('un id que no es un uuid también da 404', () =>
      como(app, ana).get('/grupos/1').expect(404));
  });

  describe('guards: solo la creadora puede invitar', () => {
    it.each([
      ['crear una invitación', 'post', '/invitaciones'],
      ['ver las invitaciones', 'get', '/invitaciones'],
      ['borrar el grupo', 'delete', ''],
    ] as const)('Bea no puede %s (403)', (_caso, metodo, ruta) =>
      como(app, bea)[metodo](`/grupos/${grupoId}${ruta}`).expect(403),
    );

    it('Bea no puede anular un enlace (403)', async () => {
      const activas: Res = await como(app, ana).get(
        `/grupos/${grupoId}/invitaciones`,
      );
      await como(app, bea)
        .delete(`/grupos/${grupoId}/invitaciones/${activas.body[0].id}`)
        .expect(403);
    });
  });

  describe('salir y caducar', () => {
    it('la creadora no puede salir, solo borrar el grupo', () =>
      como(app, ana).delete(`/grupos/${grupoId}/miembros/yo`).expect(400));

    it('Bea sale del grupo y deja de verlo', async () => {
      await como(app, bea).delete(`/grupos/${grupoId}/miembros/yo`).expect(204);
      await como(app, bea).get(`/grupos/${grupoId}`).expect(404);
    });

    it('un grupo caducado deja de mostrarse y nadie puede usarlo', async () => {
      await app
        .get(DataSource)
        .getRepository(Grupo)
        .update(grupoId, { caducaEn: yaCaducado() });
      const lista: Res = await como(app, ana).get('/grupos').expect(200);
      expect(lista.body).toEqual([]);
      await como(app, ana).get(`/grupos/${grupoId}`).expect(404);
      await como(app, carla).get(`/invitaciones/${codigo}`).expect(404);
    });

    it('la creadora borra un grupo y desaparece todo lo suyo', async () => {
      const nuevo: Res = await como(app, ana)
        .post('/grupos')
        .send({ nombre: 'Para borrar', duracion: '1s', maxPersonas: 2 })
        .expect(201);
      await como(app, ana)
        .post(`/grupos/${nuevo.body.id}/invitaciones`)
        .expect(201);
      await como(app, ana).delete(`/grupos/${nuevo.body.id}`).expect(204);
      const invitaciones = await app
        .get(DataSource)
        .getRepository(Invitacion)
        .countBy({ grupoId: nuevo.body.id });
      expect(invitaciones).toBe(0);
    });
  });
});
