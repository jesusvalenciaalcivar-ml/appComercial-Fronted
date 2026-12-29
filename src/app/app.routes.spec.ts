import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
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

  it('todas las secciones del menú tienen su página', async () => {
    const harness = await RouterTestingHarness.create('/');
    const html = harness.routeNativeElement!.ownerDocument.body;
    const secciones = [...html.querySelectorAll('nav a')].map((a) => a.getAttribute('href')!);
    expect(secciones).toHaveLength(14);
    for (const seccion of secciones) {
      await harness.navigateByUrl(seccion);
      expect(TestBed.inject(Router).url).toBe(seccion);
      expect(html.querySelector(`nav a[href="${seccion}"]`)?.getAttribute('aria-current')).toBe(
        'page',
      );
    }
  });

  it('una dirección que no existe lleva al inicio', async () => {
    const harness = await RouterTestingHarness.create('/no-existe');
    expect(harness.routeNativeElement!.querySelector('app-dashboard')).not.toBeNull();
  });

  it('el detalle de un pedido se abre directo y «Pedidos» sigue marcado en el menú', async () => {
    const harness = await RouterTestingHarness.create('/pedidos/1058');
    const html = harness.routeNativeElement!.ownerDocument.body;
    expect(html.querySelector('app-panel app-pedido-detalle h1')?.textContent).toContain('#1058');
    expect(html.querySelector('nav a[href="/pedidos"]')?.getAttribute('aria-current')).toBe('page');
  });
});
