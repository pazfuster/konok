import { hora, textoQuedada } from './texto-quedada';

describe('textoQuedada', () => {
  it('escribe el día de la semana, la fecha y las horas', () => {
    expect(textoQuedada('2026-12-19', 1200, 120)).toBe(
      'sábado 19 dic, 20:00 – 22:00',
    );
  });

  it('acepta medias horas y quedadas hasta las 24:00', () => {
    expect(textoQuedada('2027-01-04', 1350, 90)).toBe(
      'lunes 4 ene, 22:30 – 24:00',
    );
  });

  it('pone los minutos con dos cifras', () => {
    expect(hora(545)).toBe('9:05');
  });
});
