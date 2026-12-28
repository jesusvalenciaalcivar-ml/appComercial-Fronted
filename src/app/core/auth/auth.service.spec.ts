import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from './auth.service';

const sesion = (token: string) => ({
  tokenAcceso: token,
  expiraEnSegundos: 900,
  usuario: { id: '1', nombres: 'Ana', apellidos: 'Mora', email: 'ana@dondiego.ec', rol: 'ADMIN' },
});
const esperar = () => new Promise((listo) => setTimeout(listo));

describe('AuthService', () => {
  let http: HttpTestingController;
  let auth: AuthService;
  let navegar: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    localStorage.clear();
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });

  afterEach(() => http.verify());

  function iniciarSesion() {
    auth.login('ana@dondiego.ec', 'clave').subscribe();
    http.expectOne('/api/v1/auth/panel/login').flush(sesion('token-1'));
  }

  it('salir() limpia la sesión y va a /login aunque la petición falle', async () => {
    iniciarSesion();

    auth.salir();
    expect(auth.autenticado()).toBe(false);
    http.expectOne('/api/v1/auth/panel/salir').error(new ProgressEvent('error'));
    await esperar();

    expect(navegar).toHaveBeenCalledWith('/login');
  });

  it('avisa a los 25 minutos sin actividad y a los 30 llama a salir con el motivo', async () => {
    vi.useFakeTimers();
    try {
      iniciarSesion();

      await vi.advanceTimersByTimeAsync(25 * 60_000);
      expect(auth.aviso()).toBe('inactividad');
      await vi.advanceTimersByTimeAsync(5 * 60_000);
      expect(auth.autenticado()).toBe(false);
      http
        .expectOne('/api/v1/auth/panel/salir')
        .flush(null, { status: 204, statusText: 'No Content' });
      await vi.advanceTimersByTimeAsync(0);

      expect(navegar).toHaveBeenCalledWith('/login?motivo=inactividad');
    } finally {
      vi.useRealTimers();
    }
  });

  describe('con actividad', () => {
    const MINUTO = 60_000;
    const teclear = () => document.dispatchEvent(new KeyboardEvent('keydown'));

    beforeEach(() => {
      vi.useFakeTimers();
      iniciarSesion();
    });
    afterEach(() => vi.useRealTimers());

    it('renueva a partir de los 5 minutos de la última renovación, nunca antes', async () => {
      vi.advanceTimersByTime(4 * MINUTO);
      teclear();
      http.expectNone('/api/v1/auth/panel/renovar');

      vi.advanceTimersByTime(MINUTO);
      teclear();
      http.expectOne('/api/v1/auth/panel/renovar').flush(sesion('token-2'));
      await vi.advanceTimersByTimeAsync(0);
      expect(auth.token()).toBe('token-2');

      // La cuenta vuelve a empezar desde la renovación
      vi.advanceTimersByTime(MINUTO);
      teclear();
      http.expectNone('/api/v1/auth/panel/renovar');
    });

    it('sin actividad no renueva: el límite de inactividad sigue mandando', async () => {
      await vi.advanceTimersByTimeAsync(29 * MINUTO);
      http.expectNone('/api/v1/auth/panel/renovar');
    });

    it('si esa renovación falla, cierra la sesión y manda a /login', async () => {
      vi.advanceTimersByTime(5 * MINUTO);
      teclear();
      http
        .expectOne('/api/v1/auth/panel/renovar')
        .flush(null, { status: 401, statusText: 'Unauthorized' });
      await vi.advanceTimersByTimeAsync(0);

      expect(auth.autenticado()).toBe(false);
      expect(navegar).toHaveBeenCalledWith('/login?motivo=expirada');
    });
  });

  it('tras un F5, respeta las 8 h contadas desde el login: avisa 5 min antes y cierra', async () => {
    vi.useFakeTimers();
    try {
      // El login fue hace 7 h 50 min, en esta u otra pestaña
      localStorage.setItem('panel-inicio-sesion', String(Date.now() - (8 * 60 - 10) * 60_000));
      auth.renovar().subscribe();
      http.expectOne('/api/v1/auth/panel/renovar').flush(sesion('token-2'));

      await vi.advanceTimersByTimeAsync(5 * 60_000);
      expect(auth.aviso()).toBe('expirada');
      await vi.advanceTimersByTimeAsync(5 * 60_000);
      http
        .expectOne('/api/v1/auth/panel/salir')
        .flush(null, { status: 204, statusText: 'No Content' });
      await vi.advanceTimersByTimeAsync(0);

      expect(auth.aviso()).toBeNull();
      expect(navegar).toHaveBeenCalledWith('/login?motivo=expirada');
    } finally {
      vi.useRealTimers();
    }
  });

  it('al salir en una pestaña, las demás también cierran sesión', async () => {
    // Dos instancias = dos pestañas: no comparten memoria, solo el canal y el servidor
    const pestana2 = TestBed.runInInjectionContext(() => new AuthService());
    iniciarSesion();
    pestana2.login('ana@dondiego.ec', 'clave').subscribe();
    http.expectOne('/api/v1/auth/panel/login').flush(sesion('token-1'));

    auth.salir();
    http
      .expectOne('/api/v1/auth/panel/salir')
      .flush(null, { status: 204, statusText: 'No Content' });

    await vi.waitFor(() => expect(pestana2.autenticado()).toBe(false));
    expect(navegar).toHaveBeenNthCalledWith(2, '/login');
    // La otra pestaña no vuelve a llamar a salir: el servidor ya cerró la sesión
  });

  describe('con navigator.locks', () => {
    const nombres: string[] = [];

    // Candado falso: como el del navegador, atiende las tareas de una en una
    beforeEach(() => {
      let cola: Promise<unknown> = Promise.resolve();
      Object.defineProperty(navigator, 'locks', {
        configurable: true,
        value: {
          request: (nombre: string, tarea: () => Promise<unknown>) => {
            nombres.push(nombre);
            const turno = cola.then(() => tarea());
            cola = turno.catch(() => undefined);
            return turno;
          },
        },
      });
    });
    afterEach(() => delete (navigator as { locks?: unknown }).locks);

    it('dos pestañas nunca envían la cookie a la vez: la segunda espera la respuesta de la primera', async () => {
      // Dos instancias = dos pestañas: no comparten memoria, solo el candado y el servidor
      const pestana1 = auth;
      const pestana2 = TestBed.runInInjectionContext(() => new AuthService());

      pestana1.renovar().subscribe();
      pestana2.renovar().subscribe();
      await esperar();
      http.expectOne('/api/v1/auth/panel/renovar').flush(sesion('token-2'));
      await esperar();
      http.expectOne('/api/v1/auth/panel/renovar').flush(sesion('token-3'));
      await esperar();

      expect(nombres).toEqual(['renovar-sesion', 'renovar-sesion']);
      expect(pestana1.token()).toBe('token-2');
      expect(pestana2.token()).toBe('token-3');
    });
  });
});
