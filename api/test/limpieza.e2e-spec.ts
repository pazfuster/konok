import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { Grupo } from '../src/grupos/grupo.entity';
import { Invitacion } from '../src/grupos/invitacion.entity';
import { sumarDias } from '../src/huecos/calcular-huecos';
import { ahoraEnMadrid } from '../src/huecos/zona-horaria';
import { LimpiezaService } from '../src/limpieza/limpieza.service';
import { Quedada } from '../src/quedadas/quedada.entity';
import { Usuaria } from '../src/usuarias/usuaria.entity';
import { borrarUsuarias, crearApp, crearUsuaria } from './utilidades';

describe('Limpieza automática (e2e)', () => {
  let app: INestApplication<App>;
  let datos: DataSource;
  let ana: Usuaria;
  const ids: Record<string, string> = {};

  const HOY = ahoraEnMadrid().fecha;
  const DIA = 24 * 3600 * 1000;

  beforeAll(async () => {
    app = await crearApp();
    datos = app.get(DataSource);
    ana = await crearUsuaria(app, 'Ana');

    const grupos = datos.getRepository(Grupo);
    const quedadas = datos.getRepository(Quedada);
    const invitaciones = datos.getRepository(Invitacion);
    const grupo = (caducaEn: Date) =>
      grupos.save({
        nombre: 'Prueba',
        color: '#DDF4EF',
        maxPersonas: 5,
        caducaEn,
        creadoraId: ana.id,
      });
    const quedada = (grupoId: string, fecha: string) =>
      quedadas.save({
        fecha,
        minutoInicio: 600,
        duracionMinutos: 60,
        grupoId,
        proponenteId: ana.id,
      });
    const invitacion = (grupoId: string, caducaEn: Date, anulada = false) =>
      invitaciones.save({
        codigo: `prueba-${Math.random()}`,
        caducaEn,
        anulada,
        grupoId,
      });

    const caducado = await grupo(new Date(Date.now() - DIA));
    const activo = await grupo(new Date(Date.now() + 30 * DIA));
    ids.caducado = caducado.id;
    ids.activo = activo.id;
    ids.quedadaDelCaducado = (await quedada(caducado.id, HOY)).id;
    ids.antigua = (await quedada(activo.id, sumarDias(HOY, -100))).id;
    ids.reciente = (await quedada(activo.id, sumarDias(HOY, -10))).id;
    ids.invCaducada = (
      await invitacion(activo.id, new Date(Date.now() - DIA))
    ).id;
    ids.invAnulada = (
      await invitacion(activo.id, new Date(Date.now() + DIA), true)
    ).id;
    ids.invValida = (
      await invitacion(activo.id, new Date(Date.now() + DIA))
    ).id;

    await app.get(LimpiezaService).limpiar();
  });

  afterAll(async () => {
    await borrarUsuarias(app, [ana]);
    await app?.close();
  });

  const existe = async (entidad: any, id: string) =>
    (await datos.getRepository(entidad).countBy({ id })) === 1;

  it('borra los grupos caducados con todo lo de dentro', async () => {
    expect(await existe(Grupo, ids.caducado)).toBe(false);
    expect(await existe(Quedada, ids.quedadaDelCaducado)).toBe(false);
    expect(await existe(Grupo, ids.activo)).toBe(true);
  });

  it('borra las quedadas de hace más de 3 meses, no las recientes', async () => {
    expect(await existe(Quedada, ids.antigua)).toBe(false);
    expect(await existe(Quedada, ids.reciente)).toBe(true);
  });

  it('borra las invitaciones caducadas o anuladas', async () => {
    expect(await existe(Invitacion, ids.invCaducada)).toBe(false);
    expect(await existe(Invitacion, ids.invAnulada)).toBe(false);
    expect(await existe(Invitacion, ids.invValida)).toBe(true);
  });
});
