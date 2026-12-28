import {
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

const sesion = (token: string) => ({
  tokenAcceso: token,
  expiraEnSegundos: 900,
  usuario: { id: '1', nombres: 'Ana', apellidos: 'Mora', email: 'ana@dondiego.ec', rol: 'ADMIN' },
});
const NO_AUTORIZADO = { status: 401, statusText: 'Unauthorized' };
// Deja que terminen las promesas de la renovación
const esperar = () => new Promise((listo) => setTimeout(listo));

describe('authInterceptor', () => {
  let http: HttpTestingController;
  let cliente: HttpClient;
  let auth: AuthService;
  let navegar: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    cliente = TestBed.inject(HttpClient);
    auth = TestBed.inject(AuthService);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    auth.login('ana@dondiego.ec', 'clave').subscribe();
    http.expectOne('/api/v1/auth/panel/login').flush(sesion('token-1'));
  });

  // Falla si quedó alguna petición sin revisar, por ejemplo una segunda renovación
  afterEach(() => http.verify());

  const panel = (req: { url: string }) => req.url.startsWith('/api/v1/panel/');
  const bearer = (url: string) => http.expectOne(url).request.headers.get('Authorization');

  it('pone el Bearer solo en rutas del panel', () => {
    cliente.get('/api/v1/panel/pedidos').subscribe();
    cliente.post('/api/v1/auth/panel/salir', null).subscribe();
    cliente.get('/api/v1/panel/../auth/panel/renovar').subscribe();
    cliente.get('https://otro-sitio.com/api/v1/panel/pedidos').subscribe();

    expect(bearer('/api/v1/panel/pedidos')).toBe('Bearer token-1');
    expect(bearer('/api/v1/auth/panel/salir')).toBeNull();
    expect(bearer('/api/v1/panel/../auth/panel/renovar')).toBeNull();
    expect(bearer('https://otro-sitio.com/api/v1/panel/pedidos')).toBeNull();
  });

  it('varios 401 a la vez comparten una renovación y cada petición se reintenta una sola vez', async () => {
    const respuestas: unknown[] = [];
    const errores: unknown[] = [];
    for (const url of ['/api/v1/panel/a', '/api/v1/panel/b', '/api/v1/panel/c']) {
      cliente
        .get(url)
        .subscribe({ next: (r) => respuestas.push(r), error: (e) => errores.push(e) });
    }

    http.match(panel).forEach((req) => req.flush(null, NO_AUTORIZADO));
    http.expectOne('/api/v1/auth/panel/renovar').flush(sesion('token-2'));
    await esperar();

    const reintentos = http.match(panel);
    expect(reintentos.map((req) => req.request.headers.get('Authorization'))).toEqual([
      'Bearer token-2',
      'Bearer token-2',
      'Bearer token-2',
    ]);
    reintentos[0].flush({ ok: true });
    reintentos[1].flush({ ok: true });
    // Si el reintento también da 401 no hay otra renovación: afterEach lo comprueba
    reintentos[2].flush(null, NO_AUTORIZADO);
    await esperar();

    expect(respuestas).toHaveLength(2);
    expect(errores).toHaveLength(1);
  });

  it('si la renovación falla, cierra la sesión y manda a /login', async () => {
    let error: unknown;
    cliente.get('/api/v1/panel/a').subscribe({ error: (e) => (error = e) });

    http.expectOne('/api/v1/panel/a').flush(null, NO_AUTORIZADO);
    http.expectOne('/api/v1/auth/panel/renovar').flush(null, NO_AUTORIZADO);
    await esperar();

    expect(auth.autenticado()).toBe(false);
    expect(navegar).toHaveBeenCalledWith('/login?motivo=expirada');
    expect((error as HttpErrorResponse).status).toBe(401);
  });

  it('no toca otros errores', () => {
    let error: unknown;
    cliente.get('/api/v1/panel/a').subscribe({ error: (e) => (error = e) });

    http.expectOne('/api/v1/panel/a').flush(null, { status: 403, statusText: 'Forbidden' });

    expect((error as HttpErrorResponse).status).toBe(403);
    expect(auth.autenticado()).toBe(true);
  });
});
