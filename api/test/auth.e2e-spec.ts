import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { Repository } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configurarApp } from '../src/config/configurar-app';
import { Usuaria } from '../src/usuarias/usuaria.entity';
import { UsuariasService } from '../src/usuarias/usuarias.service';

describe('Inicio de sesión (e2e)', () => {
  let app: INestApplication<App>;
  let jwtService: JwtService;
  let repositorio: Repository<Usuaria>;
  let usuaria: Usuaria;

  // Pide /auth/yo con el JWT indicado en la cookie
  const pedirYo = (jwt: string) =>
    request(app.getHttpServer())
      .get('/auth/yo')
      .set('Cookie', `konok_sesion=${jwt}`);

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();

    jwtService = app.get(JwtService);
    repositorio = app.get(getRepositoryToken(Usuaria));
    // Usuaria de prueba con un email único, que se borra al terminar
    usuaria = await repositorio.save({
      nombre: 'Usuaria de prueba',
      email: `${randomUUID()}@konok.test`,
    });
  });

  afterAll(async () => {
    if (usuaria) await repositorio.delete({ id: usuaria.id });
    await app?.close();
  });

  it('sin sesión da error 401', () =>
    request(app.getHttpServer()).get('/auth/yo').expect(401));

  it('con una sesión válida devuelve solo nombre, email y si es invitada', () =>
    pedirYo(jwtService.sign({ sub: usuaria.id }))
      .expect(200)
      .expect({
        nombre: usuaria.nombre,
        email: usuaria.email,
        invitada: false,
      }));

  it('con un JWT firmado con otra clave da error 401', () =>
    pedirYo(
      jwtService.sign({ sub: usuaria.id }, { secret: 'clave-de-una-atacante' }),
    ).expect(401));

  it('con un JWT caducado da error 401', () =>
    pedirYo(jwtService.sign({ sub: usuaria.id }, { expiresIn: -1 })).expect(
      401,
    ));

  it('si la cuenta ya no existe da error 401', () =>
    pedirYo(jwtService.sign({ sub: randomUUID() })).expect(401));

  it('al entrar lleva a Google con un código de seguridad', async () => {
    const res = await request(app.getHttpServer())
      .get('/auth/google')
      .expect(302);
    const url = new URL(res.headers.location);
    expect(url.hostname).toBe('accounts.google.com');
    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toContain(`konok_estado=${url.searchParams.get('state')}`);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
  });

  it('rechaza una vuelta de Google que no empezó aquí', async () => {
    const res = await request(app.getHttpServer())
      .get('/auth/google/callback?code=robado&state=inventado')
      .expect(302);
    expect(res.headers.location).toBe(
      'http://localhost:8100/entrar?error=google',
    );
    expect(String(res.headers['set-cookie'])).not.toContain('konok_sesion');
  });

  it('al salir borra la cookie de sesión', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/salir')
      .expect(204);
    expect(res.headers['set-cookie'][0]).toContain('konok_sesion=;');
  });

  it('la segunda vez que entra no se crea otra cuenta', async () => {
    const resultado = await app
      .get(UsuariasService)
      .buscarOCrear(usuaria.email!, usuaria.nombre);
    expect(resultado.esNueva).toBe(false);
    expect(resultado.usuaria.id).toBe(usuaria.id);
  });

  it('envía las cabeceras de seguridad y CORS solo para la app', async () => {
    const res = await request(app.getHttpServer())
      .get('/salud')
      .set('Origin', 'https://otra-web.com');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['access-control-allow-origin']).toBe(
      'http://localhost:8100',
    );
  });
});
