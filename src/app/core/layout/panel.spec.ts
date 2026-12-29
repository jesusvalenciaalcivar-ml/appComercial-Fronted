import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PedidosService } from '../../shared/pedidos/pedidos.service';
import { ProductosService } from '../../shared/productos/productos.service';
import { AuthService, Usuario } from '../auth/auth.service';
import { Panel } from './panel';

describe('Panel', () => {
  const usuario = signal<Usuario | null>(null);
  const salir = vi.fn();

  async function crear(datos: Partial<Usuario> = {}) {
    usuario.set({
      id: '1',
      nombres: 'Carlos Andrés',
      apellidos: 'Moreira Zambrano',
      email: 'carlos@dondiego.ec',
      rol: 'ADMIN',
      ...datos,
    });
    TestBed.configureTestingModule({
      imports: [Panel],
      providers: [
        // Cualquier sección es válida: aquí solo importa que el menú se cierre al navegar
        provideRouter([{ path: '**', children: [] }]),
        { provide: AuthService, useValue: { usuario, salir, aviso: signal(null) } },
      ],
    });
    const fixture = TestBed.createComponent(Panel);
    await fixture.whenStable();
    return { fixture, html: fixture.nativeElement as HTMLElement };
  }

  beforeEach(() => salir.mockClear());

  it('muestra el primer nombre y apellido, las iniciales y el rol', async () => {
    const { html } = await crear();
    expect(html.querySelector('.datos strong')?.textContent).toBe('Carlos Moreira');
    expect(html.querySelector('.avatar')?.textContent?.trim()).toBe('CM');
    expect(html.querySelector('.datos small')?.textContent).toBe('Administrador');
  });

  // constructor: existe en todo objeto de JavaScript, por eso los roles van en un switch
  it.each(['CLIENTE', 'constructor'])('un rol desconocido (%s) no muestra texto', async (rol) => {
    const { html } = await crear({ rol });
    expect(html.querySelector('.datos small')?.textContent).toBe('');
  });

  it('el contador de Transferencias baja al aprobar y desaparece al terminar', async () => {
    const { fixture, html } = await crear();
    const contador = () =>
      html.querySelector('a[href="/transferencias"] .contador')?.textContent ?? null;
    const servicio = TestBed.inject(PedidosService);
    expect(contador()).toBe('3');
    servicio.avanzar(servicio.porVerificar()[0]);
    await fixture.whenStable();
    expect(contador()).toBe('2');
    servicio.porVerificar().forEach((pedido) => servicio.avanzar(pedido));
    await fixture.whenStable();
    expect(contador()).toBeNull();
  });

  it('el contador de Stock baja al ajustar uno que estaba bajo', async () => {
    const { fixture, html } = await crear();
    const contador = () => html.querySelector('a[href="/stock"] .contador')?.textContent;
    const servicio = TestBed.inject(ProductosService);
    expect(contador()).toBe('6');
    servicio.ajustarStock(servicio.porReponer()[0].presentacion, 50, 'Conteo físico');
    await fixture.whenStable();
    expect(contador()).toBe('5');
  });

  it('el menú del usuario cierra sesión', async () => {
    const { html } = await crear();
    const boton = [...html.querySelectorAll<HTMLButtonElement>('#menu-usuario button')].find((b) =>
      b.textContent?.includes('Cerrar sesión'),
    );
    boton?.click();
    expect(salir).toHaveBeenCalledOnce();
  });

  it('☰ abre el menú lateral con el foco dentro y Escape lo cierra devolviendo el foco', async () => {
    const { fixture, html } = await crear();
    const boton = html.querySelector<HTMLButtonElement>('.boton-menu')!;
    const lateral = html.querySelector('#menu-lateral')!;
    // jsdom no aplica @media: sin esto el botón sigue oculto como en computadora y no recibe el foco
    boton.style.display = 'inline-flex';

    boton.click();
    await fixture.whenStable();
    expect(lateral.classList).toContain('abierto');
    expect(boton.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(lateral.querySelector('a'));

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(lateral.classList).not.toContain('abierto');
    expect(boton.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(boton);
  });

  it('elegir una sección cierra el menú lateral', async () => {
    const { fixture, html } = await crear();
    html.querySelector<HTMLButtonElement>('.boton-menu')!.click();
    await fixture.whenStable();

    html.querySelector<HTMLAnchorElement>('#menu-lateral a[href="/pedidos"]')!.click();
    await fixture.whenStable();
    expect(html.querySelector('#menu-lateral')!.classList).not.toContain('abierto');
  });
});
