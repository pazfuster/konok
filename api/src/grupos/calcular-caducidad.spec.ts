import { DuracionVinculo } from './dto/crear-grupo.dto';
import { calcularCaducidad } from './grupos.service';

describe('calcularCaducidad', () => {
  const desde = new Date(2026, 0, 15, 12, 0); // 15 de enero de 2026, 12:00

  it.each([
    [DuracionVinculo.SEMANA, new Date(2026, 0, 22, 12, 0)],
    [DuracionVinculo.MES, new Date(2026, 1, 15, 12, 0)],
    [DuracionVinculo.TRES_MESES, new Date(2026, 3, 15, 12, 0)],
    [DuracionVinculo.SEIS_MESES, new Date(2026, 6, 15, 12, 0)],
    [DuracionVinculo.ANIO, new Date(2027, 0, 15, 12, 0)],
  ])('%s caduca el %s', (duracion, esperada) => {
    expect(calcularCaducidad(duracion, desde)).toEqual(esperada);
  });

  it('no cambia la fecha de partida', () => {
    const copia = new Date(desde);
    calcularCaducidad(DuracionVinculo.ANIO, desde);
    expect(desde).toEqual(copia);
  });
});
