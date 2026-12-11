import { ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { SaludController } from './salud.controller';

describe('SaludController', () => {
  // Base de datos de mentira: así el test no necesita conectarse a Neon
  const query = jest.fn();
  const controlador = new SaludController({ query } as unknown as DataSource);

  it('responde ok si la base de datos funciona', async () => {
    query.mockResolvedValue([]);
    expect(await controlador.comprobar()).toEqual({
      api: 'ok',
      baseDeDatos: 'ok',
    });
  });

  it('da error 503 si la base de datos no responde', async () => {
    query.mockRejectedValue(new Error('sin conexión'));
    await expect(controlador.comprobar()).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
