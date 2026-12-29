import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService } from '../../../core/auth/auth.service';
import { PEDIDOS } from '../../../shared/pedidos/datos-ejemplo';
import { PedidosService } from '../../../shared/pedidos/pedidos.service';
import { PedidoDetalle } from './pedido-detalle';
import { Pedidos } from '../lista/pedidos';

describe('Detalle del pedido', () => {
  let harness: RouterTestingHarness;
  let html: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: AuthService,
          useValue: { usuario: signal({ nombres: 'Carlos', apellidos: 'Moreira' }) },
        },
        provideRouter([
          {
            path: 'pedidos',
            component: Pedidos,
            children: [{ path: ':numero', component: PedidoDetalle }],
          },
        ]),
      ],
    });
    harness = await RouterTestingHarness.create('/pedidos');
    html = harness.routeNativeElement!;
  });

  const abrir = (numero: number | string) => harness.navigateByUrl(`/pedidos/${numero}`);
  const detalle = () => html.querySelector('app-pedido-detalle')!;
  const texto = (selector: string) =>
    detalle().querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  const productos = () =>
    [...detalle().querySelectorAll('.producto strong')].map((nombre) => nombre.textContent);

  it('el #1058 sale como en el diseño', async () => {
    await abrir(1058);
    expect(texto('h1')).toBe('Pedido #1058 En camino');
    expect(productos()).toEqual(['Queso fresco', 'Arroz blanco', 'Leche entera', 'Aceite vegetal']);
    expect(texto('tbody tr')).toMatch(/1,5 lb ?\$2\.50 -\$0\.37 \$3\.20$/);
    expect(texto('.cuentas')).toBe(
      'Subtotal$17.25Ahorro por ofertas-$0.84Envío (1,8 km)$1.20Total$17.61',
    );
    expect(texto('.pago')).toBe('MétodoContra entregaPaga con$50.00Cambio a llevar$32.39');
    expect(texto('.historial')).toMatch(
      /10:15 .*10:22 .*10:48 · Ana Vera · Repartidor: Juan Carlos/,
    );
  });

  it('cada ojito abre su propio pedido, con sus productos y su cliente', async () => {
    const ojitos = [...html.querySelectorAll<HTMLAnchorElement>('a.boton-fila')];
    expect(ojitos.length).toBe(10);
    for (const [i, ojito] of ojitos.entries()) {
      const pedido = PEDIDOS[i];
      ojito.click();
      await harness.fixture.whenStable();
      expect(texto('h1')).toContain(`#${pedido.numero}`);
      expect(productos()).toEqual(pedido.productos.map((producto) => producto.nombre));
      expect(texto('.cliente')).toContain(`${pedido.cliente.nombres} ${pedido.cliente.apellidos}`);
      await harness.navigateByUrl('/pedidos');
    }
  });

  it('al volver, la lista sigue en la misma página y con los mismos filtros', async () => {
    const lista = html.querySelector<HTMLElement>('div')!;
    [...html.querySelectorAll<HTMLElement>('footer button')]
      .find((boton) => boton.textContent!.trim() === '2')!
      .click();
    await harness.fixture.whenStable();
    expect(lista.hidden).toBe(false);

    await abrir(1053);
    expect(lista.hidden).toBe(true);

    detalle().querySelector<HTMLElement>('.ruta a')!.click();
    await harness.fixture.whenStable();
    expect(html.querySelector('app-pedido-detalle')).toBeNull();
    expect(lista.hidden).toBe(false);
    expect(html.querySelector('footer p')?.textContent).toContain('11–20');
  });

  it('para retiro no muestra dirección, envío ni mapa', async () => {
    await abrir(1057);
    expect(texto('.columnas')).toContain('Retiro en la sucursal');
    expect(texto('.cuentas')).not.toContain('Envío');
    expect(detalle().querySelector('.mapa')).toBeNull();
  });

  const botones = () =>
    [...detalle().querySelectorAll('.acciones .boton')].map((boton) => boton.textContent!.trim());
  const botonVerde = () => detalle().querySelector<HTMLButtonElement>('.boton.verde')!;
  const avanzar = async (accion: string) => {
    expect(botonVerde().textContent!.trim()).toBe(accion);
    botonVerde().click();
    await harness.fixture.whenStable();
  };
  const recorrido = () =>
    [...detalle().querySelectorAll('.historial strong')].map((paso) => paso.textContent).join(' ');
  const estadoDelPago = () =>
    [...detalle().querySelectorAll('.tarjeta')].at(-1)!.querySelector('.dato')?.textContent;

  it.each([
    [1065, ['Cancelar pedido', 'Imprimir', 'Confirmar pedido']],
    [1063, ['Cancelar pedido', 'Imprimir', 'Revisar transferencia']],
    [1062, ['Cancelar pedido', 'Imprimir', 'Empezar preparación']],
    [1064, ['Cancelar pedido', 'Imprimir', 'Marcar como listo']],
    [1057, ['Cancelar pedido', 'Imprimir', 'Marcar como entregado']],
    [1058, ['Cancelar pedido', 'Imprimir', 'Marcar como entregado']],
    [1056, ['Imprimir']],
    [1055, ['Imprimir']],
  ])('el #%i ofrece %j', async (numero, esperados) => {
    await abrir(numero);
    expect(botones()).toEqual(esperados);
  });

  it('a domicilio recorre todos los estados y pide repartidor antes de salir', async () => {
    await abrir(1063);
    expect(estadoDelPago()).toBe('Por verificar');
    // Se aprueba en la sección Transferencias, viendo el comprobante
    expect(detalle().querySelector('a.boton.verde')?.getAttribute('href')).toBe(
      '/transferencias?pedido=1063',
    );
    const servicio = TestBed.inject(PedidosService);
    servicio.avanzar(servicio.porVerificar()[0]);
    await harness.fixture.whenStable();
    expect(estadoDelPago()).toBe('Aprobado');
    await avanzar('Empezar preparación');
    await avanzar('Marcar como listo');

    expect(botonVerde().disabled).toBe(true);
    const repartidor = detalle().querySelector('select')!;
    repartidor.value = 'Byron Chila';
    repartidor.dispatchEvent(new Event('change'));
    await harness.fixture.whenStable();
    expect(botonVerde().disabled).toBe(false);

    await avanzar('Enviar con repartidor');
    // Ya salió: el repartidor queda fijo
    expect(detalle().querySelector('select')).toBeNull();
    expect(texto('.historial li:last-child small')).toBe(
      'Ahora · Carlos Moreira · Repartidor: Byron Chila',
    );
    await avanzar('Marcar como entregado');

    expect(recorrido()).toBe('Pendiente Confirmado En preparación Listo En camino Entregado');
    expect(botones()).toEqual(['Imprimir']);
  });

  it('con la transferencia rechazada muestra el motivo y no deja confirmar', async () => {
    const servicio = TestBed.inject(PedidosService);
    servicio.rechazarTransferencia(servicio.porVerificar()[0], 'No llegó a la cuenta');
    await abrir(1063);
    expect(estadoDelPago()).toBe('Rechazado');
    expect(texto('.rechazo')).toBe(
      'Motivo del rechazo: No llegó a la cuenta Falta que el cliente envíe otro comprobante.',
    );
    expect(botones()).toEqual(['Cancelar pedido', 'Imprimir']);
  });

  it('para retiro no pasa por «En camino» y al entregar queda cobrado', async () => {
    await abrir(1064);
    expect(estadoDelPago()).toBe('Pendiente');
    await avanzar('Marcar como listo');
    expect(estadoDelPago()).toBe('Pendiente');
    await avanzar('Marcar como entregado');
    expect(recorrido()).toBe('Pendiente Confirmado En preparación Listo Entregado');
    expect(estadoDelPago()).toBe('Aprobado');
    expect(botones()).toEqual(['Imprimir']);
  });

  it('al avanzar un pedido la lista se actualiza sin cambiar de página', async () => {
    const pestana = (nombre: string) =>
      [...html.querySelectorAll('.pestanas button')]
        .find((boton) => boton.textContent!.includes(nombre))!
        .querySelector('span')!.textContent;
    [...html.querySelectorAll<HTMLElement>('footer button')]
      .find((boton) => boton.textContent!.trim() === '2')!
      .click();
    await abrir(1052);
    await avanzar('Marcar como listo');
    await harness.navigateByUrl('/pedidos');

    expect(html.querySelector('footer p')?.textContent).toContain('11–20');
    expect([pestana('Preparando'), pestana('Listos')]).toEqual(['1', '2']);
    const fila = [...html.querySelectorAll('tbody tr')].find((tr) =>
      tr.textContent!.includes('#1052'),
    )!;
    expect(fila.querySelector('app-estado-pedido')?.textContent).toBe('Listo');
  });

  // El pedido y el pago tienen cada uno su estado, como en la base de datos
  it.each([
    [1065, 'Pendiente', 'Aprobado'],
    [1063, 'Pendiente', 'Por verificar'],
    [1062, 'Confirmado', 'Aprobado'],
    [1058, 'En camino', 'Pendiente'],
    [1056, 'Entregado', 'Aprobado'],
    [1055, 'Cancelado', 'Rechazado'],
  ])('el #%i está «%s» y su pago «%s»', async (numero, estado, pago) => {
    await abrir(numero);
    expect(texto('h1 app-estado-pedido')).toBe(estado);
    expect(estadoDelPago()).toBe(pago);
  });

  it.each([
    [1056, 'Pendiente Confirmado En preparación Listo En camino Entregado'],
    [1054, 'Pendiente Confirmado En preparación Listo Entregado'],
    [1055, 'Pendiente Cancelado'],
  ])('el historial del #%i recorre: %s', async (numero, esperado) => {
    await abrir(numero);
    expect(recorrido()).toBe(esperado);
  });

  it.each(['9999', 'abc'])('un número que no existe (%s) lo dice', async (numero) => {
    await abrir(numero);
    expect(texto('h1')).toBe(`No encontramos el pedido #${numero}`);
    expect(detalle().querySelector('.columnas')).toBeNull();
  });
});
