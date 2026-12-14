import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { Grupo } from '../src/grupos/grupo.entity';
import { Miembro } from '../src/grupos/miembro.entity';
import { Actividad } from '../src/horario/actividad.entity';
import { FranjaOcupada } from '../src/horario/franja-ocupada.entity';
import { lunesDeLaSemana, sumarDias } from '../src/huecos/calcular-huecos';
import { ahoraEnMadrid } from '../src/huecos/zona-horaria';
import { Quedada } from '../src/quedadas/quedada.entity';
import { Respuesta } from '../src/quedadas/respuesta.entity';
import { Usuaria } from '../src/usuarias/usuaria.entity';
import { borrarUsuarias, como, crearApp, crearUsuaria } from './utilidades';

type Res = { body: Record<string, any> };

describe('Borrar la cuenta (e2e)', () => {
  let app: INestApplication<App>;
  let datos: DataSource;
  let ana: Usuaria;
  let bea: Usuaria;
  let amigasDeAna: string; // grupo de Ana, donde también está Bea
  let grupoDeBea: string; // grupo que creó Bea
  let quedadaDeBea: string; // quedada que Bea propone en el grupo de Ana
  let quedadaDeAna: string; // quedada de Ana a la que Bea dice "Voy"

  const LUNES = sumarDias(lunesDeLaSemana(ahoraEnMadrid().fecha), 7);

  beforeAll(async () => {
    app = await crearApp();
    datos = app.get(DataSource);
    [ana, bea] = await Promise.all([
      crearUsuaria(app, 'Ana'),
      crearUsuaria(app, 'Bea'),
    ]);

    // Ana crea un grupo e invita a Bea
    const grupo: Res = await como(app, ana)
      .post('/grupos')
      .send({ nombre: 'Amigas', duracion: '1m', maxPersonas: 5 })
      .expect(201);
    amigasDeAna = grupo.body.id;
    const inv: Res = await como(app, ana)
      .post(`/grupos/${amigasDeAna}/invitaciones`)
      .expect(201);
    await como(app, bea)
      .post(`/invitaciones/${inv.body.enlace.split('/unirse/')[1]}/unirse`)
      .expect(201);

    // Bea tiene su propio grupo, su horario y sus quedadas
    const suyo: Res = await como(app, bea)
      .post('/grupos')
      .send({ nombre: 'Gym', duracion: '1m', maxPersonas: 5 })
      .expect(201);
    grupoDeBea = suyo.body.id;
    const clase: Res = await como(app, bea)
      .post('/horario/actividades')
      .send({ nombre: 'Clase', color: '#DDF4EF' })
      .expect(201);
    await como(app, bea)
      .put('/horario/franjas')
      .send({
        franjas: [
          { diaSemana: 2, minutoInicio: 480, actividadId: clase.body.id },
        ],
      })
      .expect(200);
    const q1: Res = await como(app, bea)
      .post(`/grupos/${amigasDeAna}/quedadas`)
      .send({ fecha: LUNES, minutoInicio: 1200, duracionMinutos: 60 })
      .expect(201);
    quedadaDeBea = q1.body.id;
    const q2: Res = await como(app, ana)
      .post(`/grupos/${amigasDeAna}/quedadas`)
      .send({ fecha: LUNES, minutoInicio: 1080, duracionMinutos: 60 })
      .expect(201);
    quedadaDeAna = q2.body.id;
    await como(app, bea)
      .put(`/quedadas/${quedadaDeAna}/respuesta`)
      .send({ valor: 'voy' })
      .expect(200);
  });

  afterAll(async () => {
    await borrarUsuarias(app, [ana, bea]);
    await app?.close();
  });

  it('sin sesión da error 401', () =>
    request(app.getHttpServer()).delete('/auth/yo').expect(401));

  it('borra la cuenta y cierra la sesión', async () => {
    const res = await como(app, bea).delete('/auth/yo').expect(204);
    expect(res.headers['set-cookie'][0]).toContain('konok_sesion=;');
  });

  it('su sesión antigua ya no sirve', () =>
    request(app.getHttpServer())
      .get('/auth/yo')
      .set(
        'Cookie',
        `konok_sesion=${app.get(JwtService).sign({ sub: bea.id })}`,
      )
      .expect(401));

  it('no queda ningún dato suyo', async () => {
    const cuenta = (entidad: any, donde: object) =>
      datos.getRepository(entidad).countBy(donde);
    expect(await cuenta(Usuaria, { id: bea.id })).toBe(0);
    expect(await cuenta(Actividad, { usuariaId: bea.id })).toBe(0);
    expect(await cuenta(FranjaOcupada, { usuariaId: bea.id })).toBe(0);
    expect(await cuenta(Miembro, { usuariaId: bea.id })).toBe(0);
    expect(await cuenta(Respuesta, { usuariaId: bea.id })).toBe(0);
    expect(await cuenta(Quedada, { id: quedadaDeBea })).toBe(0);
    expect(await cuenta(Grupo, { id: grupoDeBea })).toBe(0);
  });

  it('el grupo de Ana sigue, ahora sin Bea', async () => {
    const res: Res = await como(app, ana)
      .get(`/grupos/${amigasDeAna}`)
      .expect(200);
    expect(res.body.miembros).toHaveLength(1);
    const quedada: Res = await como(app, ana)
      .get(`/grupos/${amigasDeAna}/quedadas`)
      .expect(200);
    expect(quedada.body.map((q: { id: string }) => q.id)).toEqual([
      quedadaDeAna,
    ]);
    expect(quedada.body[0].van).toEqual(['Ana']);
  });
});
