import {
  diasEntre,
  duracionTexto,
  fechaCorta,
  fechaLarga,
  horaTexto,
  hoyEnMadrid,
  lunesDe,
  rangoSemana,
  sumarDias,
} from './formato';

describe('formato', () => {
  it('horaTexto', () => {
    expect(horaTexto(480)).toBe('8:00');
    expect(horaTexto(1110)).toBe('18:30');
    expect(horaTexto(1440)).toBe('24:00');
  });

  it('duracionTexto', () => {
    expect(duracionTexto(30)).toBe('30 min');
    expect(duracionTexto(60)).toBe('1 h');
    expect(duracionTexto(90)).toBe('1 h 30 min');
  });

  it('fechaLarga y fechaCorta', () => {
    expect(fechaLarga('2026-12-21')).toBe('Lunes 21 de diciembre');
    expect(fechaCorta('2026-12-21')).toBe('Lun 21 dic');
  });

  it('rangoSemana, dentro de un mes y entre dos', () => {
    expect(rangoSemana('2026-12-14')).toBe('14 – 20 dic');
    expect(rangoSemana('2026-12-28')).toBe('28 dic – 3 ene');
  });

  it('hoyEnMadrid usa la hora de España', () => {
    // 23:30 en UTC el 31 de diciembre ya es 1 de enero en Madrid
    expect(hoyEnMadrid(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01');
  });

  it('sumarDias cambia de mes y de año', () => {
    expect(sumarDias('2026-12-30', 3)).toBe('2027-01-02');
    expect(sumarDias('2027-01-02', -3)).toBe('2026-12-30');
  });

  it('lunesDe devuelve el lunes de esa semana', () => {
    expect(lunesDe('2026-12-17')).toBe('2026-12-14'); // jueves
    expect(lunesDe('2026-12-20')).toBe('2026-12-14'); // domingo
    expect(lunesDe('2026-12-14')).toBe('2026-12-14'); // lunes
  });

  it('diasEntre cuenta los días', () => {
    expect(diasEntre('2026-12-14', '2026-12-20')).toBe(6);
  });
});
