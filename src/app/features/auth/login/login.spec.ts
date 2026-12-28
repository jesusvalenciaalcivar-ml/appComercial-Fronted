import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Login } from './login';

describe('Login', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'login', component: Login }]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  // Llena el formulario, lo envía y responde como lo haría el backend
  async function intentarLogin(status: number, headers: Record<string, string> = {}) {
    const fixture = TestBed.createComponent(Login);
    await fixture.whenStable();
    const pagina: HTMLElement = fixture.nativeElement;
    const escribir = (selector: string, valor: string) => {
      const input = pagina.querySelector<HTMLInputElement>(selector)!;
      input.value = valor;
      input.dispatchEvent(new Event('input'));
    };

    escribir('#email', 'ana@dondiego.ec');
    escribir('#password', 'clave-secreta');
    pagina.querySelector('form')!.dispatchEvent(new Event('submit'));

    http
      .expectOne('/api/v1/auth/panel/login')
      .flush({ detail: 'detalle interno del servidor' }, { status, statusText: 'Error', headers });
    await fixture.whenStable();
    return pagina;
  }

  it('401: muestra un mensaje genérico y borra la contraseña', async () => {
    const pagina = await intentarLogin(401);

    expect(pagina.querySelector('[role=alert]')?.textContent).toContain(
      'Correo o contraseña incorrectos.',
    );
    expect(pagina.textContent).not.toContain('detalle interno del servidor');
    expect(pagina.querySelector<HTMLInputElement>('#password')!.value).toBe('');
  });

  it('429: dice cuántos minutos esperar según Retry-After', async () => {
    const pagina = await intentarLogin(429, { 'Retry-After': '300' });

    expect(pagina.querySelector('[role=alert]')?.textContent).toContain('5 min');
  });

  it.each([
    ['inactividad', 'Tu sesión se cerró por inactividad.'],
    ['expirada', 'Tu sesión expiró. Vuelve a iniciar sesión.'],
  ])('motivo=%s muestra su mensaje', async (motivo, mensaje) => {
    const harness = await RouterTestingHarness.create(`/login?motivo=${motivo}`);

    expect(harness.routeNativeElement?.querySelector('[role=alert]')?.textContent).toContain(
      mensaje,
    );
  });

  // constructor: existe en todo objeto de JavaScript, por eso los mensajes van en un switch
  it.each(['otro', 'constructor', '%3Cscript%3E'])('motivo=%s no muestra nada', async (motivo) => {
    const harness = await RouterTestingHarness.create(`/login?motivo=${motivo}`);
    expect(harness.routeNativeElement?.querySelector('[role=alert]')).toBeNull();
  });
});
