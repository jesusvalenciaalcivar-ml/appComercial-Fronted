import { ahora, cualDia, cuando, haceDias } from './fecha';

describe('fecha', () => {
  afterEach(() => vi.useRealTimers());

  it('cuando dice Hoy, Ayer o la fecha, según el día del calendario', () => {
    // 00:30 del 1 de enero: ayer fue otro mes y otro año
    vi.useFakeTimers({ now: new Date(2027, 0, 1, 0, 30), toFake: ['Date'] });
    expect(cuando(new Date(2027, 0, 1, 0, 5).toISOString())).toBe('Hoy 00:05');
    expect(cuando(new Date(2026, 11, 31, 23, 59).toISOString())).toBe('Ayer 23:59');
    expect(cuando(new Date(2026, 11, 30, 23, 59).toISOString())).toBe('30 dic 2026');
    expect(cuando(null)).toBe('—');
    expect(cualDia('2027-01-01')).toBe('Hoy');
    expect(cualDia('2026-12-31')).toBe('Ayer');
    expect(cualDia('2026-12-30')).toBe('30 dic 2026');
    expect(cualDia('2027-02-03')).toBe('3 feb');
    expect(ahora()).toBe('2027-01-01T00:30');
    expect(haceDias(1)).toBe('2026-12-31');
    expect(haceDias(-31)).toBe('2027-02-01');
  });
});
