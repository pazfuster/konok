import {
  diasEntre,
  duracionTexto,
  fechaCorta,
  fechaLarga,
  haceCuanto,
  horaTexto,
  hoyEnMadrid,
  lunesDe,
  pasadoHasta,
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

  it('pasadoHasta: días pasados, hoy y días futuros', () => {
    const ahora = new Date('2026-12-15T13:10:00Z'); // 14:10 en Madrid
    expect(pasadoHasta('2026-12-14', ahora)).toBe(1440);
    expect(pasadoHasta('2026-12-15', ahora)).toBe(870); // hasta las 14:30
    expect(pasadoHasta('2026-12-16', ahora)).toBe(0);
    // A las 14:30 en punto, la franja de 14:30 todavía vale
    expect(pasadoHasta('2026-12-15', new Date('2026-12-15T13:30:00Z'))).toBe(870);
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

  it('haceCuanto', () => {
    const ahora = new Date('2026-12-14T12:00:00Z');
    expect(haceCuanto('2026-12-14T11:59:40Z', ahora)).toBe('ahora');
    expect(haceCuanto('2026-12-14T11:45:00Z', ahora)).toBe('hace 15 min');
    expect(haceCuanto('2026-12-14T09:00:00Z', ahora)).toBe('hace 3 h');
    expect(haceCuanto('2026-12-13T10:00:00Z', ahora)).toBe('ayer');
    expect(haceCuanto('2026-12-10T12:00:00Z', ahora)).toBe('hace 4 días');
  });
});
