import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ProductosService } from '../../shared/productos/productos.service';
import { Stock } from './stock';

describe('Stock', () => {
  let fixture: ComponentFixture<Stock>;
  let html: HTMLElement;
  let servicio: ProductosService;

  beforeEach(async () => {
    // jsdom todavía no sabe abrir ventanas <dialog>
    let antes: HTMLElement;
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
      antes = document.activeElement as HTMLElement;
      this.querySelector('input')?.focus();
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
      antes.focus();
    };
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(Stock);
    servicio = TestBed.inject(ProductosService);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    html = fixture.nativeElement;
  });

  const texto = (elemento: Element | null | undefined) =>
    elemento?.textContent?.replace(/\s+/g, ' ').trim();
  const ventana = () => html.querySelector('dialog')!;
  const tarjetas = () => [...html.querySelectorAll('.valor')].map((valor) => texto(valor));
  const filas = () =>
    [...html.querySelectorAll('tbody tr')].map((tr) =>
      [...tr.querySelectorAll('td')]
        .slice(0, 6)
        .map((td) => texto(td))
        .join(' | '),
    );
  const nombres = () => [...html.querySelectorAll('.producto strong')].map((e) => texto(e));
  const pulsar = async (nombre: string, dentro: Element = html) => {
    const boton = [...dentro.querySelectorAll('button')].find(
      (uno) => (uno.getAttribute('aria-label') ?? texto(uno)) === nombre,
    )!;
    boton.focus();
    boton.click();
    await fixture.whenStable();
  };
  const cambiar = async (selector: string, valor: string) => {
    const campo = html.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    campo.value = valor;
    campo.dispatchEvent(new Event(campo instanceof HTMLSelectElement ? 'change' : 'input'));
    await fixture.whenStable();
  };
  const presentacion = (sku: string) =>
    servicio.existencias().find((una) => una.presentacion.sku === sku)!.presentacion;

  it('las tarjetas cuentan lo que está a la venta', async () => {
    // 27 presentaciones menos la del manjar, que está inactivo
    expect(tarjetas().slice(0, 3)).toEqual(['26', '4', '2']);
    const valor = servicio
      .existencias()
      .reduce((total, { presentacion: { stock, costo } }) => total + stock * costo!, 0);
    expect(Number(tarjetas()[3]!.replace(/[$,]/g, ''))).toBeCloseTo(valor, 2);
    expect(html.querySelector('.kpi .nota')).toBeNull();

    // Una sin costo se avisa: el valor queda incompleto
    const queso = servicio.productos()[0];
    const [libra, bloque] = queso.presentaciones;
    servicio.guardar({ ...queso, presentaciones: [{ ...libra, costo: null }, bloque] });
    await fixture.whenStable();
    expect(texto(html.querySelector('.kpi .nota'))).toBe('Falta el costo de 1');
  });

  it('muestra primero lo que hay que reponer, y después lo demás', () => {
    expect(filas()).toEqual([
      'Huevos de granjaCubeta 30 u | HUE-30 | 12 | 15 | Stock bajo | Hoy 09:12',
      'MantequillaBarra 250 g | MAN-250 | 4 | 10 | Stock bajo | Hoy 09:12',
      'Harina de trigoFunda 1 kg | HAR-1K | 6 | 10 | Stock bajo | Hoy 09:12',
      'Café molidoFunda 400 g | CAF-400 | 0 | 10 | Sin stock | Hoy 09:12',
      'Jugo de naranjaCartón 1 L | JUG-1L | 5 | 10 | Stock bajo | Hoy 09:12',
      'Limón sutilFunda 20 u | LIM-20 | 0 | 10 | Sin stock | Hoy 09:12',
      'Queso frescoPor libra | QSO-LB | 18,5 lb | 10 lb | Normal | Hoy 09:12',
      'Queso frescoBloque 2 lb | QSO-B2 | 14 | 10 | Normal | Hoy 09:12',
      'Queso mozzarellaBloque 500 g | QMZ-500 | 24 | 8 | Normal | Hoy 09:12',
      'Leche enteraFunda 1 L | LEC-1L | 96 | 40 | Normal | Hoy 09:12',
    ]);
    expect(texto(html.querySelector('footer p'))).toBe('Mostrando 1–10 de 26 presentaciones');
  });

  it('busca por nombre y por SKU, y combina los filtros', async () => {
    await cambiar('.buscar input', 'qso-b2');
    expect(filas()).toEqual(['Queso frescoBloque 2 lb | QSO-B2 | 14 | 10 | Normal | Hoy 09:12']);
    await cambiar('.buscar input', 'azucar');
    expect(nombres()).toEqual(['Azúcar blanca']);
    await cambiar('.buscar input', '');
    await cambiar('[aria-label="Estado"]', 'SIN');
    expect(nombres()).toEqual(['Café molido', 'Limón sutil']);
    // Víveres incluye a las que tiene dentro
    await cambiar('[aria-label="Categoría"]', 'c4');
    expect(nombres()).toEqual(['Café molido']);
    await cambiar('[aria-label="Estado"]', 'BAJO');
    expect(nombres()).toEqual(['Huevos de granja', 'Harina de trigo']);
    await cambiar('.buscar input', 'nada');
    expect(texto(html.querySelector('.vacio'))).toContain('Ninguna presentación coincide');
  });

  it('ajustar cambia el stock, la fecha, el estado y las tarjetas', async () => {
    await pulsar('Ajustar Mantequilla, Barra 250 g');
    expect(texto(ventana().querySelector('p'))).toBe(
      'Mantequilla, Barra 250 g. El sistema dice que hay 4.',
    );
    expect(document.activeElement?.id).toBe('contado');
    await cambiar('#contado', '20');
    expect(texto(ventana().querySelector('#diferencia'))).toBe('Diferencia: +16');
    await cambiar('#motivo', ' Conteo del lunes ');
    await pulsar('Guardar ajuste', ventana());

    expect(ventana().open).toBe(false);
    expect(texto(html.querySelector('[role=status]'))).toBe(
      '«Mantequilla, Barra 250 g» pasó de 4 a 20. Motivo: Conteo del lunes',
    );
    expect(presentacion('MAN-250').stock).toBe(20);
    expect(Date.now() - Date.parse(presentacion('MAN-250').ultimoMovimiento!)).toBeLessThan(5000);
    expect(tarjetas().slice(0, 3)).toEqual(['26', '3', '2']);
    // Solo cambió esa
    expect(presentacion('HUE-30').stock).toBe(12);
  });

  it('al guardar, el cursor vuelve al botón aunque la fila cambie de lugar', async () => {
    await pulsar('Ajustar Queso fresco, Por libra');
    await cambiar('#contado', '9');
    await cambiar('#motivo', 'Conteo');
    await pulsar('Guardar ajuste', ventana());
    expect(nombres()[0]).toBe('Queso fresco');
    expect(document.activeElement?.getAttribute('aria-label')).toBe(
      'Ajustar Queso fresco, Por libra',
    );
  });

  it('acepta decimales solo en lo que se pesa, y cero', async () => {
    await pulsar('Ajustar Queso fresco, Por libra');
    await cambiar('#contado', '16,25');
    expect(texto(ventana().querySelector('#diferencia'))).toBe('Diferencia: -2,25 lb');
    await cambiar('#motivo', 'Merma');
    await pulsar('Guardar ajuste', ventana());
    expect(presentacion('QSO-LB').stock).toBe(16.25);

    await pulsar('Ajustar Queso mozzarella, Bloque 500 g');
    expect(ventana().querySelector<HTMLInputElement>('#motivo')!.value).toBe('');
    await cambiar('#contado', '0');
    await cambiar('#motivo', 'Se dañó');
    await pulsar('Guardar ajuste', ventana());
    expect(tarjetas()[2]).toBe('3');
  });

  it.each([
    ['', 'Escribe cuántas hay, sin decimales.'],
    ['2,5', 'Escribe cuántas hay, sin decimales.'],
    ['-3', 'Escribe cuántas hay, sin decimales.'],
    ['doce', 'Escribe cuántas hay, sin decimales.'],
    ['12', 'Es lo mismo que ya dice el sistema.'],
  ])('no guarda la cantidad «%s»', async (valor, esperado) => {
    await pulsar('Ajustar Huevos de granja, Cubeta 30 u');
    await cambiar('#motivo', 'Conteo');
    await cambiar('#contado', valor);
    expect(ventana().querySelector('.error')).toBeNull();
    await pulsar('Guardar ajuste', ventana());
    expect(texto(ventana().querySelector('.error'))).toBe(esperado);
    expect(document.activeElement?.id).toBe('contado');
    expect(ventana().open).toBe(true);
    expect(presentacion('HUE-30').stock).toBe(12);
  });

  it('sin motivo no guarda', async () => {
    await pulsar('Ajustar Huevos de granja, Cubeta 30 u');
    await cambiar('#contado', '30');
    await cambiar('#motivo', '   ');
    await pulsar('Guardar ajuste', ventana());
    expect(texto(ventana().querySelector('.error'))).toBe('Escribe por qué se ajusta.');
    expect(document.activeElement?.id).toBe('motivo');
    expect(presentacion('HUE-30').stock).toBe(12);
  });

  it('un movimiento de otro día muestra la fecha, y una nueva sin movimientos, una raya', async () => {
    const [huevos] = servicio.porReponer();
    const con = (ultimoMovimiento: string | null) =>
      servicio.guardar({
        ...huevos.producto,
        presentaciones: [{ ...huevos.presentacion, ultimoMovimiento }],
      });
    // Mediodía de este computador: así la prueba da igual en cualquier zona horaria
    con(new Date(2025, 11, 3, 12).toISOString());
    await fixture.whenStable();
    expect(filas()[0]).toContain('| 3 dic 2025');
    con(null);
    await fixture.whenStable();
    expect(filas()[0]).toContain('| —');
  });

  it('lo que no está a la venta no aparece', async () => {
    servicio.activar(servicio.productos()[0], false);
    await fixture.whenStable();
    expect(nombres()).not.toContain('Queso fresco');
    expect(tarjetas()[0]).toBe('24');
  });
});
