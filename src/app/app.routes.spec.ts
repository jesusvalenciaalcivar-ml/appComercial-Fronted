import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { AuthService } from './core/auth/auth.service';

describe('Rutas del panel', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        {
          provide: AuthService,
          useValue: {
            autenticado: () => true,
            usuario: signal({ nombres: 'Carlos', apellidos: 'Moreira', rol: 'ADMIN' }),
            aviso: signal(null),
          },
        },
      ],
    });
  });

  it('la raíz muestra el dashboard dentro del marco', async () => {
    const harness = await RouterTestingHarness.create('/');
    const html = harness.routeNativeElement!.ownerDocument.body;
    expect(html.querySelector('app-panel nav')).not.toBeNull();
    expect(html.querySelector('app-panel app-dashboard')).not.toBeNull();
  });

  it('una sección sin página muestra «En construcción» dentro del marco', async () => {
    const harness = await RouterTestingHarness.create('/clientes');
    const html = harness.routeNativeElement!.ownerDocument.body;
    expect(html.querySelector('app-panel app-proximamente h1')?.textContent).toBe(
      'En construcción',
    );
    expect(html.querySelector('a[href="/clientes"]')?.getAttribute('aria-current')).toBe('page');
  });

  it('el detalle de un pedido se abre directo y «Pedidos» sigue marcado en el menú', async () => {
    const harness = await RouterTestingHarness.create('/pedidos/1058');
    const html = harness.routeNativeElement!.ownerDocument.body;
    expect(html.querySelector('app-panel app-pedido-detalle h1')?.textContent).toContain('#1058');
    expect(html.querySelector('nav a[href="/pedidos"]')?.getAttribute('aria-current')).toBe('page');
  });
});
