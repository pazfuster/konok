import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configurarApp } from '../src/config/configurar-app';
import { Usuaria } from '../src/usuarias/usuaria.entity';

// Herramientas comunes para los tests de extremo a extremo.

export async function crearApp() {
  const modulo = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = modulo.createNestApplication<INestApplication<App>>();
  configurarApp(app);
  await app.init();
  return app;
}

// Crea una usuaria de prueba con un email único (que termina en @konok.test)
export function crearUsuaria(app: INestApplication<App>, nombre: string) {
  return app
    .get(DataSource)
    .getRepository(Usuaria)
    .save({
      nombre,
      email: `${randomUUID()}@konok.test`,
    });
}

// Borra las usuarias de prueba. Por CASCADE se borra también todo lo suyo.
export async function borrarUsuarias(
  app: INestApplication<App>,
  usuarias: Usuaria[],
) {
  const ids = usuarias.filter(Boolean).map((u) => u.id);
  if (ids.length > 0) {
    await app.get(DataSource).getRepository(Usuaria).delete(ids);
  }
}

// Un cliente HTTP que va con la sesión iniciada de esa usuaria
export function como(app: INestApplication<App>, usuaria: Usuaria) {
  const cookie = `konok_sesion=${app.get(JwtService).sign({ sub: usuaria.id })}`;
  const servidor = app.getHttpServer();
  return {
    get: (url: string) => request(servidor).get(url).set('Cookie', cookie),
    post: (url: string) => request(servidor).post(url).set('Cookie', cookie),
    put: (url: string) => request(servidor).put(url).set('Cookie', cookie),
    patch: (url: string) => request(servidor).patch(url).set('Cookie', cookie),
    delete: (url: string) =>
      request(servidor).delete(url).set('Cookie', cookie),
  };
}
