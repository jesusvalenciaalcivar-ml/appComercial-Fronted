import { marcarInicioDeSesion, vigilarSesion } from './vigilar-sesion';

const MINUTO = 60_000;
const HORA = 60 * MINUTO;

describe('vigilarSesion', () => {
  let detener: () => void;
  const alActividad = vi.fn();
  const alAvisar = vi.fn();
  const alExpirar = vi.fn();
  const iniciar = () => (detener = vigilarSesion({ alActividad, alAvisar, alExpirar }));
  const teclear = () => document.dispatchEvent(new KeyboardEvent('keydown'));
  const ultimoAviso = () => alAvisar.mock.lastCall?.[0];

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    [alActividad, alAvisar, alExpirar].forEach((espia) => espia.mockClear());
  });
  afterEach(() => {
    detener();
    vi.useRealTimers();
  });

  it('avisa a los 25 minutos sin actividad y cierra a los 30', () => {
    iniciar();

    vi.advanceTimersByTime(25 * MINUTO - 1);
    expect(ultimoAviso()).toBeNull();
    vi.advanceTimersByTime(1);
    expect(ultimoAviso()).toBe('inactividad');

    vi.advanceTimersByTime(5 * MINUTO - 1);
    expect(alExpirar).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(alExpirar).toHaveBeenCalledExactlyOnceWith('inactividad');
  });

  it('la actividad quita el aviso de inactividad y reinicia la cuenta', () => {
    iniciar();

    vi.advanceTimersByTime(26 * MINUTO);
    expect(ultimoAviso()).toBe('inactividad');
    teclear();
    expect(ultimoAviso()).toBeNull();

    vi.advanceTimersByTime(29 * MINUTO);
    expect(alExpirar).not.toHaveBeenCalled();
    vi.advanceTimersByTime(MINUTO);
    expect(alExpirar).toHaveBeenCalledExactlyOnceWith('inactividad');
  });

  it('avisa de la actividad como mucho una vez cada 10 segundos', () => {
    iniciar();

    vi.advanceTimersByTime(10_000);
    teclear();
    document.dispatchEvent(new MouseEvent('mousemove'));
    vi.advanceTimersByTime(9_999);
    document.dispatchEvent(new MouseEvent('mousemove'));
    expect(alActividad).toHaveBeenCalledOnce();

    vi.advanceTimersByTime(1);
    document.dispatchEvent(new MouseEvent('mousemove'));
    expect(alActividad).toHaveBeenCalledTimes(2);
  });

  it('cuenta la actividad de otra pestaña', () => {
    iniciar();

    vi.advanceTimersByTime(20 * MINUTO);
    localStorage.setItem('panel-ultima-actividad', String(Date.now()));

    // Minuto 44: sin la otra pestaña ya se habría cerrado
    vi.advanceTimersByTime(24 * MINUTO);
    expect(alAvisar).not.toHaveBeenCalledWith('inactividad');
    expect(alExpirar).not.toHaveBeenCalled();
    // Minuto 45: 5 min antes del nuevo cierre (20 + 30)
    vi.advanceTimersByTime(MINUTO);
    expect(ultimoAviso()).toBe('inactividad');
  });

  it('a las 7 h 55 min avisa del máximo, la actividad no lo quita, y a las 8 h cierra', () => {
    marcarInicioDeSesion();
    iniciar();

    // Alguien que trabaja sin parar: nunca se cierra por inactividad
    for (let minuto = 10; minuto <= 470; minuto += 10) {
      vi.advanceTimersByTime(10 * MINUTO);
      teclear();
    }
    expect(ultimoAviso()).toBeNull();

    vi.advanceTimersByTime(5 * MINUTO);
    expect(ultimoAviso()).toBe('expirada');
    teclear();
    expect(ultimoAviso()).toBe('expirada');

    vi.advanceTimersByTime(5 * MINUTO - 1);
    expect(alExpirar).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(alExpirar).toHaveBeenCalledExactlyOnceWith('expirada');
    expect(Date.now() - Number(localStorage.getItem('panel-inicio-sesion'))).toBe(8 * HORA);
  });

  it('al detenerse quita los listeners y el temporizador', () => {
    iniciar();

    detener();
    vi.advanceTimersByTime(20 * MINUTO);
    document.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(60 * MINUTO);

    expect(localStorage.getItem('panel-ultima-actividad')).toBeNull();
    expect(alExpirar).not.toHaveBeenCalled();
  });
});
