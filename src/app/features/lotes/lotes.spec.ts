import { formatDate } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ProductosService } from '../../shared/productos/productos.service';
import { Lotes } from './lotes';

describe('Lotes y vencimientos', () => {
  let fixture: ComponentFixture<Lotes>;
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
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(Lotes);
    servicio = TestBed.inject(ProductosService);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    html = fixture.nativeElement;
  });
  afterEach(() => vi.useRealTimers());

  const texto = (elemento: Element | null | undefined) =>
    elemento?.textContent?.replace(/\s+/g, ' ').trim();
  const ventana = () => html.querySelector('dialog')!;
  const tarjetas = () => [...html.querySelectorAll('.valor')].map((valor) => texto(valor));
  const codigos = () =>
    [...html.querySelectorAll('tbody td:nth-child(2)')].map((celda) => texto(celda));
  const pulsar = async (nombre: string, dentro: Element = html) => {
    [...dentro.querySelectorAll('button')]
      .find((boton) => (boton.getAttribute('aria-label') ?? texto(boton)) === nombre)!
      .click();
    await fixture.whenStable();
  };
  const cambiar = async (selector: string, valor: string) => {
    const campo = html.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    campo.value = valor;
    campo.dispatchEvent(new Event(campo instanceof HTMLSelectElement ? 'change' : 'input'));
    await fixture.whenStable();
  };
  const en = (dias: number) =>
    formatDate(new Date().setDate(new Date().getDate() + dias), 'dd/MM/yyyy', 'en');
  const presentacion = (sku: string) =>
    servicio
      .productos()
      .flatMap(({ presentaciones }) => presentaciones)
      .find((una) => una.sku === sku)!;

  it('muestra los que vencen en 30 días, primero el que vence primero', () => {
    const filas = [...html.querySelectorAll('tbody tr')].map((tr) =>
      [...tr.querySelectorAll('td')].map((td) => texto(td)).join(' | '),
    );
    expect(filas).toEqual([
      `Queso frescoPor libra | L-1009 | Matriz El Carmen | 2 lb | ${en(-1)} | Vencido | Dar de baja`,
      `Queso frescoPor libra | L-1012 | Matriz El Carmen | 6 lb | ${en(1)} | Mañana | Crear oferta`,
      `Yogur de moraBotella 1 L | Y-221 | Matriz El Carmen | 12 | ${en(4)} | 4 días | Crear oferta`,
      `MantequillaBarra 250 g | M-088 | Matriz El Carmen | 4 | ${en(6)} | 6 días | Crear oferta`,
      `Leche enteraFunda 1 L | LE-3301 | Matriz El Carmen | 48 | ${en(10)} | 10 días | `,
      `Queso mozzarellaBloque 500 g | MZ-554 | Matriz El Carmen | 24 | ${en(17)} | 17 días | `,
      `Huevos de granjaCubeta 30 u | H-0219 | Matriz El Carmen | 12 | ${en(26)} | 26 días | `,
    ]);
    const colores = [...html.querySelectorAll('.dato')].map((dato) => dato.classList[1]);
    expect(colores).toEqual(['rojo', 'rojo', 'ambar', 'ambar', 'amarillo', 'verde', 'verde']);
  });

  it('cada lote cuenta en una sola tarjeta', () => {
    expect(tarjetas()).toEqual(['1', '1', '2', '3']);
  });

  it('busca por producto y por código, y combina los filtros', async () => {
    expect(html.querySelector<HTMLSelectElement>('[aria-label="Vencen en"]')!.value).toBe('30');
    await cambiar('[aria-label="Vencen en"]', '7');
    expect(codigos()).toEqual(['L-1009', 'L-1012', 'Y-221', 'M-088']);
    await cambiar('[aria-label="Vencen en"]', '-1');
    expect(codigos()).toEqual(['L-1009']);
    await cambiar('[aria-label="Vencen en"]', 'Infinity');
    expect(texto(html.querySelector('footer p'))).toBe('Mostrando 1–10 de 12 lotes');
    await cambiar('.buscar input', 'l-10');
    expect(codigos()).toEqual(['L-1009', 'L-1012', 'L-1015', 'L-1020']);
    await cambiar('.buscar input', 'huevos');
    expect(codigos()).toEqual(['H-0219']);
    await cambiar('.buscar input', '');
    await cambiar('[aria-label="Categoría"]', 'c4');
    expect(codigos()).toEqual(['H-0219']);
    await cambiar('[aria-label="Categoría"]', 'c8');
    expect(texto(html.querySelector('.vacio'))).toContain('Ningún lote coincide');
  });

  it('dar de baja quita el lote, lo resta del stock y quita el aviso de vencido', async () => {
    expect(texto(html.querySelector('.alerta'))).toBe(
      'El lote L-1009 de Queso fresco venció ayer y tiene 2 lb. ' +
        'Retíralo de la percha y regístralo como baja por caducidad.',
    );
    await pulsar('Dar de baja el lote L-1009');
    expect(ventana().open).toBe(true);
    expect(texto(ventana().querySelector('p'))).toContain(
      'Queso fresco, Por libra: venció ayer. Se restan 2 lb del stock',
    );
    await pulsar('Dar de baja', ventana());

    expect(ventana().open).toBe(false);
    expect(codigos()).not.toContain('L-1009');
    expect(presentacion('QSO-LB').stock).toBe(16.5);
    expect(Date.now() - Date.parse(presentacion('QSO-LB').ultimoMovimiento!)).toBeLessThan(5000);
    // La otra presentación del mismo queso no cambia
    expect(presentacion('QSO-B2').stock).toBe(14);
    expect(tarjetas()).toEqual(['0', '1', '2', '3']);
    expect(html.querySelector('.alerta')).toBeNull();
    // El cursor va al resultado, porque la fila ya no existe
    expect(texto(document.activeElement)).toBe(
      'El lote L-1009 de Queso fresco se dio de baja: 2 lb menos en el stock.',
    );
  });

  it('cancelar no cambia nada', async () => {
    await pulsar('Dar de baja el lote L-1009');
    await pulsar('Cancelar', ventana());
    expect(ventana().open).toBe(false);
    expect(codigos()).toContain('L-1009');
    expect(presentacion('QSO-LB').stock).toBe(18.5);
  });

  it('la baja no deja el stock en negativo ni con decimales de más', () => {
    const lote = servicio.lotes()[0];
    servicio.ajustarStock(presentacion('QSO-LB'), 0.3, 'Conteo físico');
    servicio.darDeBaja({ ...lote, cantidad: 0.1 });
    expect(presentacion('QSO-LB').stock).toBe(0.2);
    servicio.darDeBaja(lote);
    expect(presentacion('QSO-LB').stock).toBe(0);
  });

  it('al pasar los días, los lotes cambian de estado y el aviso los junta', async () => {
    // Dentro de 4 días, casi a medianoche: cuenta el día del calendario y no las horas
    const luego = new Date();
    luego.setDate(luego.getDate() + 4);
    luego.setHours(23, 59);
    vi.useFakeTimers({ now: luego, toFake: ['Date'] });
    html.remove();
    fixture = TestBed.createComponent(Lotes);
    await fixture.whenStable();
    html = fixture.nativeElement;

    const vence = [...html.querySelectorAll('.dato')].map((dato) => texto(dato));
    expect(vence).toEqual([
      'Vencido',
      'Vencido',
      'Hoy',
      '2 días',
      '6 días',
      '13 días',
      '22 días',
      '30 días',
    ]);
    expect(texto(html.querySelector('.alerta'))).toBe(
      'Hay 2 lotes vencidos. Retíralos de la percha y regístralos como baja por caducidad.',
    );
    await pulsar('Dar de baja el lote L-1012');
    expect(texto(ventana().querySelector('p'))).toContain('venció hace 3 días');
  });

  // Los datos de ejemplo cuentan una sola historia en Productos, Stock y Lotes
  it('los lotes suman lo mismo que el stock de su presentación', () => {
    for (const { nombre, controlaCaducidad, presentaciones } of servicio.productos()) {
      for (const { id, sku, stock } of presentaciones) {
        const suyos = servicio.lotes().filter((lote) => lote.presentacionId === id);
        const suma = suyos.reduce((total, { cantidad }) => total + cantidad, 0);
        expect([nombre, sku, suma]).toEqual([nombre, sku, controlaCaducidad ? stock : 0]);
      }
    }
  });
});
