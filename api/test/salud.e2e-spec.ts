import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

// Test de extremo a extremo: arranca la API de verdad, con su base de datos.
describe('Salud (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = modulo.createNestApplication();
    await app.init();
  });

  afterAll(() => app.close());

  it('GET /salud responde ok', () =>
    request(app.getHttpServer())
      .get('/salud')
      .expect(200)
      .expect({ api: 'ok', baseDeDatos: 'ok' }));
});
