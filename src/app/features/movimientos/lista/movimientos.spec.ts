import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { ProductosService } from '../../../shared/productos/productos.service';
import { Movimientos } from './movimientos';

describe('Movimientos de inventario', () => {
  let fixture: ComponentFixture<Movimientos>;
  let html: HTMLElement;
  let servicio: ProductosService;

  beforeEach(async () => {
    // jsdom todavía no sabe abrir ventanas <dialog>
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
    const usuario = signal({ nombres: 'Carlos Andrés', apellidos: 'Moreira Vera' });
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { usuario } }],
    });
    fixture = TestBed.createComponent(Movimientos);
    servicio = TestBed.inject(ProductosService);
    await fixture.whenStable();
    html = fixture.nativeElement;
  });

  const texto = (elemento: Element | null | undefined) =>
    elemento?.textContent?.replace(/\s+/g, ' ').trim();
  const ventana = () => html.querySelector('dialog')!;
  const filas = (dentro = '.tarjeta tbody tr') =>
    [...html.querySelectorAll(dentro)].map((tr) =>
      [...tr.querySelectorAll('td')]
        .map((td) => texto(td))
        .join(' | ')
        .replace(/ \| $/, ''),
    );
  const numeros = () => filas().map((fila) => Number(fila.slice(4, 10)));
  const cambiar = async (selector: string, valor: string) => {
    const campo = html.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    campo.value = valor;
    campo.dispatchEvent(new Event(campo instanceof HTMLSelectElement ? 'change' : 'input'));
    await fixture.whenStable();
  };
  const pulsar = async (nombre: string, dentro: Element = html) => {
    [...dentro.querySelectorAll('button')]
      .find((boton) => (boton.getAttribute('aria-label') ?? texto(boton)) === nombre)!
      .click();
    await fixture.whenStable();
  };
  const presentacion = (sku: string) =>
    servicio.existencias().find((una) => una.presentacion.sku === sku)!.presentacion;

  it('muestra los últimos 7 días, como en el diseño', () => {
    expect(filas().slice(0, 8)).toEqual([
      'MOV-000482 | Hoy 12:05 | SSalida: Venta | Pedido #1062 | Sistema | 3',
      'MOV-000481 | Hoy 10:48 | SSalida: Venta | Pedido #1058 | Sistema | 4',
      'MOV-000480 | Hoy 08:30 | EEntrada: Compra a proveedor | Fact. 001-002-4518 | Ana Vera | 12',
      'MOV-000479 | Ayer 19:40 | SSalida: Baja por caducidad | Lote Y-219 | Ana Vera | 1',
      'MOV-000478 | Ayer 18:02 | EEntrada: Pedido cancelado | Pedido #1055 | Sistema | 2',
      'MOV-000477 | Ayer 17:15 | SSalida: Ajuste negativo | Conteo físico | Carlos Moreira | 2',
      'MOV-000476 | Ayer 15:20 | SSalida: Traspaso a otra sucursal | Hacia Sucursal Centro | Carlos Moreira | 5',
      'MOV-000475 | Ayer 09:10 | EEntrada: Compra a proveedor | Fact. 001-001-9932 | Ana Vera | 8',
    ]);
    expect(texto(html.querySelector('app-paginador p'))).toBe(
      'Mostrando 1–9 de 9 movimientos · E entrada · S salida',
    );
  });

  it('busca por número, documento o producto, y combina los filtros', async () => {
    await cambiar('.buscar input', 'mov-000479');
    expect(numeros()).toEqual([479]);
    await cambiar('.buscar input', '1058');
    expect(numeros()).toEqual([481]);
    await cambiar('.buscar input', 'atun');
    expect(numeros()).toEqual([482, 480, 476]);
    await cambiar('[aria-label="Naturaleza"]', 'S');
    expect(numeros()).toEqual([482, 476]);
    await cambiar('[aria-label="Usuario"]', 'Carlos Moreira');
    expect(numeros()).toEqual([476]);
    await cambiar('[aria-label="Tipo"]', 'VENTA');
    expect(texto(html.querySelector('.vacio'))).toBe(
      'Ningún movimiento coincide con lo que buscas.',
    );
  });

  it('el período cuenta días del calendario', async () => {
    await cambiar('[aria-label="Período"]', '1');
    expect(numeros()).toEqual([482, 481, 480]);
    await cambiar('[aria-label="Período"]', '30');
    expect(numeros()).toContain(473);
    expect(numeros()).not.toContain(472);
    await cambiar('[aria-label="Período"]', '0');
    expect(texto(html.querySelector('app-paginador p'))).toContain('de 11 movimientos');
  });

  it('el ojito muestra los productos; el costo solo sale en las compras', async () => {
    await pulsar('Ver MOV-000481');
    expect(ventana().open).toBe(true);
    expect(texto(ventana().querySelector('h2'))).toBe('MOV-000481 · Venta');
    expect(filas('dialog tbody tr')).toEqual([
      'Queso fresco, Por libra | L-1012 | 1,5 lb',
      'Arroz blanco, Funda 5 lb | — | 2',
      'Leche entera, Funda 1 L | LE-3301 | 3',
      'Aceite vegetal, Botella 1 L | — | 1',
    ]);
    await pulsar('Cerrar', ventana());
    expect(ventana().open).toBe(false);
    await pulsar('Ver MOV-000475');
    expect(filas('dialog tbody tr')[0]).toBe('Queso fresco, Por libra | L-1020 | 10,5 lb | $1.80');
  });

  it('un ajuste y una baja dejan su movimiento con quién lo hizo', async () => {
    servicio.ajustarStock(presentacion('QSO-LB'), 18.2, 'Producto dañado');
    servicio.ajustarStock(presentacion('ARR-5'), 61, 'Conteo físico');
    servicio.darDeBaja(servicio.lotes()[0]);
    await fixture.whenStable();
    expect(filas().slice(0, 3)).toEqual([
      expect.stringMatching(
        /^MOV-000485 \| Hoy ..:.. \| SSalida: Baja por caducidad \| Lote L-1009 \| Carlos Moreira \| 1$/,
      ),
      expect.stringMatching(/^MOV-000484 .* EEntrada: Ajuste positivo \| Conteo físico/),
      expect.stringMatching(/^MOV-000483 .* SSalida: Ajuste negativo \| Producto dañado/),
    ]);
    // 18,5 − 18,2 daría 0,30000000000000071
    expect(servicio.movimientos()[2].detalle[0].cantidad).toBe(0.3);
    expect(presentacion('QSO-LB').stock).toBe(16.2);
    expect(presentacion('ARR-5').stock).toBe(61);
  });

  it('no se rompe si después se quitó la presentación del producto', async () => {
    const queso = servicio.productos()[0];
    servicio.guardar({ ...queso, presentaciones: queso.presentaciones.slice(1) });
    await pulsar('Ver MOV-000481');
    expect(filas('dialog tbody tr')[0]).toBe('Presentación eliminada | L-1012 | 1.5');
  });
});
