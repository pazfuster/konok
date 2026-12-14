import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource, In, IsNull } from 'typeorm';
import { Aviso, TipoAviso } from '../src/avisos/aviso.entity';
import { LimpiezaService } from '../src/limpieza/limpieza.service';
import { Usuaria } from '../src/usuarias/usuaria.entity';
import { borrarUsuarias, como, crearApp, crearUsuaria } from './utilidades';

type Res = { body: any; headers: Record<string, any> };

// Entrar SIN cuenta desde un enlace de invitación (solo con el nombre)
describe('Invitadas sin cuenta (e2e)', () => {
  let app: INestApplication<App>;
  let ana: Usuaria; // crea el grupo "Amigas" (máximo 3 personas)
  let bea: Usuaria; // tiene otro grupo, "Trabajo"
  let grupoId: string;
  let otroGrupoId: string;
  let codigo: string;
  let lucia: { id: string; cookie: string };
  const invitadas: string[] = []; // ids, para borrarlas al final

  const servidor = () => app.getHttpServer();
  const entrar = (datos: object) =>
    request(servidor()).post('/auth/invitada').send(datos);
  // Peticiones con la cookie que ha recibido la invitada
  const conCookie = (cookie: string) => ({
    get: (url: string) => request(servidor()).get(url).set('Cookie', cookie),
    post: (url: string) => request(servidor()).post(url).set('Cookie', cookie),
    delete: (url: string) =>
      request(servidor()).delete(url).set('Cookie', cookie),
  });
  const cookieDe = (res: Res) =>
    (res.headers['set-cookie'] as string[])
      .find((c) => c.startsWith('konok_sesion='))!
      .split(';')[0];
  const crearCodigo = async (u: Usuaria, grupo: string) => {
    const res: Res = await como(app, u)
      .post(`/grupos/${grupo}/invitaciones`)
      .expect(201);
    return {
      id: res.body.id as string,
      codigo: (res.body.enlace as string).split('/unirse/')[1],
    };
  };
  const repo = () => app.get(DataSource).getRepository(Usuaria);

  beforeAll(async () => {
    app = await crearApp();
    [ana, bea] = await Promise.all([
      crearUsuaria(app, 'Ana'),
      crearUsuaria(app, 'Bea'),
    ]);
    const grupo: Res = await como(app, ana)
      .post('/grupos')
      .send({ nombre: 'Amigas', duracion: '1m', maxPersonas: 3 })
      .expect(201);
    grupoId = grupo.body.id;
    const otro: Res = await como(app, bea)
      .post('/grupos')
      .send({ nombre: 'Trabajo', duracion: '1m', maxPersonas: 3 })
      .expect(201);
    otroGrupoId = otro.body.id;
    codigo = (await crearCodigo(ana, grupoId)).codigo;
  });

  afterAll(async () => {
    if (invitadas.length > 0) await repo().delete({ id: In(invitadas) });
    await borrarUsuarias(app, [ana, bea]);
    await app?.close();
  });

  it('entra solo con su nombre, recibe la sesión y queda dentro del grupo', async () => {
    const res: Res = await entrar({ codigo, nombre: '  Lucía  ' }).expect(201);
    expect(res.body).toEqual({ grupoId });

    // La cookie es la misma de siempre: httpOnly y dura 90 días
    const cabecera = (res.headers['set-cookie'] as string[]).find((c) =>
      c.startsWith('konok_sesion='),
    )!;
    expect(cabecera).toContain('HttpOnly');
    expect(cabecera).toContain(`Max-Age=${90 * 24 * 60 * 60}`);
    const cookie = cookieDe(res);

    const yo: Res = await conCookie(cookie).get('/auth/yo').expect(200);
    expect(yo.body).toEqual({ nombre: 'Lucía', email: null, invitada: true });
    const guardada = await repo().findOneByOrFail({
      nombre: 'Lucía',
      email: IsNull(),
    });
    lucia = { id: guardada.id, cookie };
    invitadas.push(guardada.id);
    expect(guardada.email).toBeNull();

    const grupos: Res = await conCookie(cookie).get('/grupos').expect(200);
    expect(grupos.body.map((g: { id: string }) => g.id)).toEqual([grupoId]);
  });

  it('avisa a quien creó el grupo, como con cualquier persona nueva', async () => {
    const aviso = await app
      .get(DataSource)
      .getRepository(Aviso)
      .findOneBy({ usuariaId: ana.id, tipo: TipoAviso.NUEVA_MIEMBRO });
    expect(aviso?.texto).toContain('Lucía');
  });

  it('pasa por los mismos guards: no ve grupos en los que no está', async () => {
    const yo = conCookie(lucia.cookie);
    await yo.get(`/grupos/${otroGrupoId}`).expect(404);
    await yo.get(`/grupos/${otroGrupoId}/huecos`).expect(404);
    await yo.get(`/grupos/${grupoId}/huecos`).expect(200);
  });

  it('no puede crear grupos', async () => {
    const res: Res = await conCookie(lucia.cookie)
      .post('/grupos')
      .send({ nombre: 'Mío', duracion: '1m', maxPersonas: 3 })
      .expect(403);
    expect(res.body.message).toBe('Para crear grupos, entra con Google');
  });

  it('rechaza códigos falsos o anulados sin crear a nadie', async () => {
    await entrar({ codigo: 'x'.repeat(43), nombre: 'Fantasma' }).expect(404);
    const anulada = await crearCodigo(ana, grupoId);
    await como(app, ana)
      .delete(`/grupos/${grupoId}/invitaciones/${anulada.id}`)
      .expect(204);
    await entrar({ codigo: anulada.codigo, nombre: 'Fantasma' }).expect(404);
    expect(await repo().countBy({ nombre: 'Fantasma' })).toBe(0);
  });

  it('valida el nombre y no acepta campos de más', async () => {
    await entrar({ codigo, nombre: '   ' }).expect(400);
    await entrar({ codigo, nombre: 'x'.repeat(41) }).expect(400);
    await entrar({ codigo, nombre: 'Eva', email: 'eva@x.es' }).expect(400);
  });

  it('si el grupo está completo da 409 y no deja una invitada suelta', async () => {
    // Ana + Lucía + Marta = 3, el máximo
    const marta: Res = await entrar({ codigo, nombre: 'Marta' }).expect(201);
    const yoMarta: Res = await conCookie(cookieDe(marta))
      .get('/auth/yo')
      .expect(200);
    expect(yoMarta.body.invitada).toBe(true);
    const idMarta = (
      await repo().findOneByOrFail({ nombre: 'Marta', email: IsNull() })
    ).id;
    invitadas.push(idMarta);

    await entrar({ codigo, nombre: 'Sobra' }).expect(409);
    expect(await repo().countBy({ nombre: 'Sobra' })).toBe(0);
  });

  it('la limpieza borra a la invitada que ya no está en ningún grupo', async () => {
    const idMarta = invitadas[1];
    await conCookie(lucia.cookie).get('/auth/yo').expect(200);
    // Lucía sale del grupo; Marta sigue dentro
    await conCookie(lucia.cookie)
      .delete(`/grupos/${grupoId}/miembros/yo`)
      .expect(204);
    await app.get(LimpiezaService).limpiar();

    expect(await repo().existsBy({ id: lucia.id })).toBe(false);
    expect(await repo().existsBy({ id: idMarta })).toBe(true);
    // Su sesión deja de valer
    await conCookie(lucia.cookie).get('/auth/yo').expect(401);
  });
});
