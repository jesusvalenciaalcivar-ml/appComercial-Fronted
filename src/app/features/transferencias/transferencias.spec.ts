import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService } from '../../core/auth/auth.service';
import { PedidosService } from '../../shared/pedidos/pedidos.service';
import { Transferencias } from './transferencias';

describe('Transferencias', () => {
  let harness: RouterTestingHarness;
  let html: HTMLElement;

  async function abrir(ruta = '/transferencias') {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: AuthService,
          useValue: { usuario: signal({ nombres: 'Carlos', apellidos: 'Moreira' }) },
        },
        provideRouter([{ path: 'transferencias', component: Transferencias }]),
      ],
    });
    harness = await RouterTestingHarness.create(ruta);
    html = harness.routeNativeElement!;
  }

  const texto = (selector: string) =>
    html.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  const lista = () =>
    [...html.querySelectorAll('.lista button')].map((fila) =>
      fila.textContent!.replace(/\s+/g, ' ').trim(),
    );
  const pulsar = async (nombre: string) => {
    [...html.querySelectorAll<HTMLButtonElement>('button')]
      .find((boton) => boton.textContent!.includes(nombre))!
      .click();
    await harness.fixture.whenStable();
  };
  const escribirMotivo = async (motivo: string) => {
    const campo = html.querySelector('textarea')!;
    campo.value = motivo;
    campo.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
  };
  const pedido = (numero: number) =>
    TestBed.inject(PedidosService)
      .pedidos()
      .find((pedido) => pedido.numero === numero)!;

  it('sale como en el diseño, con la primera abierta', async () => {
    await abrir();
    expect(lista()).toEqual([
      '#1063 · Luis MendozaBanco Pichincha · hace 8 min$12.45',
      '#1061 · Pedro ZambranoBanco del Pacífico · hace 25 min$6.80',
      '#1049 · Mónica ChávezBanco Pichincha · hace 42 min$18.90',
    ]);
    expect(texto('.detalle h2')).toBe('Pedido #1063 · Luis Mendoza');
    expect(texto('.datos dl')).toBe(
      'Monto del pedido$12.45En comprobante $12.45 · coincide Cuenta destino' +
        'Banco Pichincha · 2204556671N.º de comprobante004127730Enviado' +
        'Hoy 12:09 · hace 8 minPlazoHasta mañana 12:05',
    );
    expect(texto('.aviso.bien')).toBe('Este número de comprobante no se ha usado en otro pedido.');
  });

  it('avisa si el monto no coincide', async () => {
    await abrir('/transferencias?pedido=1061');
    expect(texto('.detalle h2')).toBe('Pedido #1061 · Pedro Zambrano');
    expect(texto('dd.mal')).toBe('$6.00 · no coincide');
  });

  it('avisa si el número de comprobante ya se usó en otro pedido', async () => {
    await abrir();
    await pulsar('#1049');
    expect(texto('.aviso.mal')).toBe('Este número de comprobante ya se usó en el pedido #1041.');
    expect(html.querySelector('.aviso.bien')).toBeNull();
  });

  it('aprobar confirma el pedido y no deja otra lista para un doble clic', async () => {
    await abrir();
    await pulsar('Aprobar y confirmar pedido');

    expect(pedido(1063)).toMatchObject({ estado: 'CONFIRMADO', estadoPago: 'APROBADO' });
    expect(pedido(1063).historial.at(-1)?.detalle).toBe('Carlos Moreira · Comprobante verificado');
    expect(lista().length).toBe(2);
    expect(texto('[role=status] p')).toBe('Pago aprobado. El pedido #1063 quedó confirmado.');
    expect(html.querySelector('[role=status] a')?.getAttribute('href')).toBe('/pedidos/1063');
    expect(html.querySelector('.boton.verde')).toBeNull();

    await pulsar('#1061');
    expect(texto('.detalle h2')).toContain('#1061');
    expect(texto('[role=status]')).toBe('');
  });

  it.each(['', '   '])('no rechaza sin un motivo (%j)', async (motivo) => {
    await abrir();
    await escribirMotivo(motivo);
    await pulsar('Rechazar');
    expect(texto('#falta-motivo')).toBe('Escribe el motivo para poder rechazarla.');
    expect(document.activeElement).toBe(html.querySelector('textarea'));
    expect(pedido(1063).estadoPago).toBe('EN_REVISION');

    await escribirMotivo('No llegó');
    expect(html.querySelector('#falta-motivo')).toBeNull();
  });

  it('rechazar guarda el motivo y el pedido sigue pendiente', async () => {
    await abrir();
    await escribirMotivo('  El monto no llegó a la cuenta ');
    await pulsar('Rechazar');
    expect(pedido(1063)).toMatchObject({
      estado: 'PENDIENTE',
      estadoPago: 'RECHAZADO',
      motivoRechazo: 'El monto no llegó a la cuenta',
    });
    expect(texto('[role=status] p')).toBe(
      'Transferencia rechazada. El pedido #1063 sigue pendiente.',
    );
  });

  it('el motivo escrito para una no pasa a la otra', async () => {
    await abrir();
    await escribirMotivo('No llegó');
    await pulsar('#1061');
    expect(html.querySelector('textarea')!.value).toBe('');
  });

  it('avisa cuando ya no queda ninguna', async () => {
    await abrir();
    const servicio = TestBed.inject(PedidosService);
    servicio.porVerificar().forEach((pendiente) => servicio.avanzar(pendiente));
    await harness.fixture.whenStable();
    expect(lista()).toEqual([]);
    expect(texto('.detalle .vacio')).toBe('No hay transferencias por verificar.');
  });
});
