import { ahoraEnMadrid } from './zona-horaria';

describe('ahoraEnMadrid', () => {
  it('en invierno Madrid va 1 hora por delante de UTC', () => {
    expect(ahoraEnMadrid(new Date('2026-12-14T07:15:00Z'))).toEqual({
      fecha: '2026-12-14',
      minuto: 8 * 60 + 15,
    });
  });

  it('en verano va 2 horas por delante, aunque cambie el día', () => {
    expect(ahoraEnMadrid(new Date('2026-07-01T22:30:00Z'))).toEqual({
      fecha: '2026-07-02',
      minuto: 30,
    });
  });

  it('a medianoche el minuto es 0', () => {
    expect(ahoraEnMadrid(new Date('2026-12-14T23:00:00Z')).minuto).toBe(0);
  });
});
