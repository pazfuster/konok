import { restarMeses } from './restar-meses';

describe('restarMeses', () => {
  it('resta meses dentro del mismo año', () => {
    expect(restarMeses('2026-12-14', 3)).toBe('2026-09-14');
  });

  it('cambia de año si hace falta', () => {
    expect(restarMeses('2027-02-10', 3)).toBe('2026-11-10');
  });
});
