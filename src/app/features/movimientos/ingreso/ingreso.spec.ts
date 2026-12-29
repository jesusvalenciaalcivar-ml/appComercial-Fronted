import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../app.routes';
import { AuthService } from '../../../core/auth/auth.service';
import { haceDias } from '../../../shared/fecha';
import { ProductosService } from '../../../shared/productos/productos.service';

describe('Ingreso de mercadería', () => {
  let harness: RouterTestingHarness;
  let servicio: ProductosService;

  // Con las rutas reales, para probar también el aviso al salir sin guardar
  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: AuthService,
          useValue: {
            autenticado: signal(true),
            usuario: signal({ nombres: 'Ana', apellidos: 'Vera' }),
            aviso: signal(null),
          },
        },
        provideRouter(routes),
      ],
    });
    servicio = TestBed.inject(ProductosService);
    harness = await RouterTestingHarness.create('/movimientos/nuevo');
    document.body.append(harness.fixture.nativeElement);
  });
  afterEach(() => vi.restoreAllMocks());

  const pagina = () => document.querySelector<HTMLElement>('app-ingreso-mercaderia')!;
  const texto = (elemento: Element | null | undefined) =>
    elemento?.textContent?.replace(/\s+/g, ' ').trim();
  const errores = () =>
    [...pagina().querySelectorAll('.error')].map((error) => texto(error)).filter(Boolean);
  const url = () => TestBed.inject(Router).url;
  const escribir = async (selector: string, valor: string) => {
    const campo = pagina().querySelector<HTMLInputElement>(selector)!;
    campo.value = valor;
    campo.dispatchEvent(new Event(campo.tagName === 'SELECT' ? 'change' : 'input'));
    await harness.fixture.whenStable();
  };
  const enFila = (fila: number, nombre: string, valor: string) =>
    escribir(`[data-fila="${fila}"] [formControlName=${nombre}]`, valor);
  const agregar = async (buscado: string) => {
    const campo = pagina().querySelector<HTMLInputElement>('#agregar')!;
    campo.value = buscado;
    campo.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await harness.fixture.whenStable();
  };
  const pulsar = async (nombre: string) => {
    [...pagina().querySelectorAll<HTMLElement>('button, a')]
      .find((e) => (e.getAttribute('aria-label') ?? e.textContent!).includes(nombre))!
      .click();
    await harness.fixture.whenStable();
  };
  const presentacion = (sku: string) =>
    servicio.existencias().find((una) => una.presentacion.sku === sku)!.presentacion;
  const lotesDe = (sku: string) =>
    servicio
      .lotes()
      .filter(({ presentacionId }) => presentacionId === presentacion(sku).id)
      .map(({ codigo, cantidad, caducidad }) => [codigo, cantidad, caducidad]);

  it('guarda el ingreso del diseño: suma el stock, los lotes y el último costo', async () => {
    await escribir('#factura', ' 001-002-4521 ');
    await escribir('#observacion', 'Entrega de proveedor de lácteos');
    await agregar('QSO-LB');
    await enFila(0, 'lote', 'L-1016');
    await enFila(0, 'caducidad', haceDias(-14));
    await enFila(0, 'cantidad', '20,5');
    await enFila(0, 'costo', '1,90');
    await agregar('yogur');
    // Un lote que ya existe, escrito en minúsculas: suma a ese
    await enFila(1, 'lote', 'y-230');
    await enFila(1, 'caducidad', haceDias(-41));
    await enFila(1, 'cantidad', '24');
    await agregar('arr-5');
    await enFila(2, 'cantidad', '30');

    const subtotales = [...pagina().querySelectorAll('tbody td.numero')].map((td) => texto(td));
    expect(subtotales).toEqual(['$38.95', '$37.20', '$87.00']);
    const [aviso, cuenta] = [...pagina().querySelectorAll('.pie p')].map((p) => texto(p));
    expect(aviso).toBe(
      'Queso fresco y Yogur de mora: el lote y la fecha de caducidad son obligatorios.',
    );
    expect(cuenta).toBe('3 productos Total$163.15');
    // Al arroz no se le pide lote
    const fijos = pagina().querySelectorAll<HTMLInputElement>('[data-fila="2"] input:disabled');
    expect([...fijos].map(({ value }) => value)).toEqual(['—', 'No aplica']);

    const antes = servicio.movimientos().length;
    await pulsar('Guardar ingreso');
    expect(url()).toBe('/movimientos');
    expect(texto(document.querySelector('app-movimientos .hecho'))).toBe(
      'El ingreso se guardó como MOV-000483 y sumó al stock.',
    );
    expect(servicio.movimientos().length).toBe(antes + 1);
    const { documento, tipo, responsable, observacion, detalle, fecha } = servicio.movimientos()[0];
    expect([documento, tipo, responsable, observacion]).toEqual([
      'Fact. 001-002-4521',
      'COMPRA',
      'Ana Vera',
      'Entrega de proveedor de lácteos',
    ]);
    expect(Math.abs(Date.now() - Date.parse(fecha))).toBeLessThan(5000);
    expect(detalle.map(({ lote, cantidad, costo }) => [lote, cantidad, costo])).toEqual([
      ['L-1016', 20.5, 1.9],
      ['y-230', 24, 1.55],
      [null, 30, 2.9],
    ]);

    expect([presentacion('QSO-LB').stock, presentacion('QSO-LB').costo]).toEqual([39, 1.9]);
    expect(presentacion('YOG-M1').stock).toBe(54);
    expect(presentacion('ARR-5').stock).toBe(90);
    expect(lotesDe('QSO-LB')).toContainEqual(['L-1016', 20.5, haceDias(-14)]);
    expect(lotesDe('YOG-M1')).toEqual([
      ['Y-221', 12, haceDias(-4)],
      ['Y-230', 42, haceDias(-41)],
    ]);
    // Uno sin caducidad no crea lote
    expect(lotesDe('ARR-5')).toEqual([]);
  });

  it('dice qué falta y lleva el cursor al primer error', async () => {
    await pulsar('Guardar ingreso');
    expect(url()).toBe('/movimientos/nuevo');
    expect(errores()).toEqual(['Escribe el número de la factura.', 'Agrega al menos un producto.']);
    expect(document.activeElement?.id).toBe('factura');

    await escribir('#factura', '001');
    await escribir('#fecha', haceDias(-1));
    await agregar('QSO-LB');
    await pulsar('Guardar ingreso');
    expect(errores()).toEqual([
      'No puede ser después de hoy.',
      'Escribe el código del lote, como L-1016.',
    ]);
    await escribir('#fecha', haceDias(0));

    const pasos: [string, string, string][] = [
      ['lote', 'l-1012', 'Elige la fecha de caducidad.'],
      ['caducidad', haceDias(1), 'Ese lote ya venció: no se puede ingresar.'],
      ['caducidad', haceDias(-9), 'Ese lote ya existe y vence el '],
      ['caducidad', haceDias(-1), 'Escribe cuánto llegó, como 18,5.'],
      ['cantidad', '-3', 'Escribe cuánto llegó, como 18,5.'],
      ['cantidad', '3,5', ''],
      ['costo', '0', 'Escribe el costo de cada una, como 1.80.'],
      ['costo', '', 'Escribe el costo de cada una, como 1.80.'],
    ];
    for (const [campo, valor, error] of pasos) {
      await enFila(0, campo, valor);
      expect(errores().join()).toContain(error);
      if (!error) expect(errores()).toEqual([]);
    }
    expect(servicio.movimientos()[0].numero).toBe(482);
  });

  it('lo que se cuenta por unidad no acepta decimales', async () => {
    await escribir('#factura', '001');
    await agregar('ARR-5');
    await enFila(0, 'cantidad', '2,5');
    await pulsar('Guardar ingreso');
    expect(errores()).toEqual(['Escribe cuántas llegaron, sin decimales.']);
  });

  it('el mismo producto no se repite, salvo que traiga otro lote', async () => {
    await agregar('ARR-5');
    await agregar('arr-5');
    expect(pagina().querySelectorAll('[data-fila]').length).toBe(1);
    await agregar('YOG-M1');
    await agregar('YOG-M1');
    expect(pagina().querySelectorAll('[data-fila]').length).toBe(3);
    await escribir('#factura', '001');
    for (const [fila, lote] of [
      [1, 'Y-300'],
      [2, 'y-300 '],
    ] as const) {
      await enFila(fila, 'lote', lote);
      await enFila(fila, 'caducidad', haceDias(-20));
      await enFila(fila, 'cantidad', '5');
    }
    await enFila(0, 'cantidad', '1');
    await pulsar('Guardar ingreso');
    expect(errores()).toEqual(['Ese lote ya está en otra fila.']);
    // Con otro código sí: dos lotes nuevos del mismo producto suman los dos
    await enFila(2, 'lote', 'Y-301');
    await pulsar('Guardar ingreso');
    expect(url()).toBe('/movimientos');
    expect(presentacion('YOG-M1').stock).toBe(40);
    expect(lotesDe('YOG-M1').map(([codigo]) => codigo)).toEqual([
      'Y-221',
      'Y-230',
      'Y-300',
      'Y-301',
    ]);
  });

  it('el buscador avisa si no encuentra nada o si hay varios', async () => {
    await agregar('queso');
    expect(errores()).toEqual(['«queso» coincide con 3: elige uno de la lista o escribe su SKU.']);
    await agregar('zapatos');
    expect(errores()).toEqual(['Ningún producto activo coincide con «zapatos».']);
    // Elegir de la lista escribe el SKU de golpe y no hace falta el Enter
    await escribir('#agregar', 'QSO-B2');
    expect(errores()).toEqual([]);
    expect(texto(pagina().querySelector('[data-fila="0"] strong'))).toBe(
      'Queso fresco · Bloque 2 lb',
    );
    await pulsar('Quitar Queso fresco');
    expect(pagina().querySelectorAll('[data-fila]').length).toBe(0);
    expect(document.activeElement?.id).toBe('agregar');
  });

  it('un ajuste positivo pide el motivo en vez de la factura', async () => {
    await escribir('#tipo', 'AJUSTE_ENTRADA');
    expect(pagina().querySelector('#factura')).toBeNull();
    await agregar('CAF-400');
    await enFila(0, 'cantidad', '4');
    await pulsar('Guardar ingreso');
    expect(errores()).toEqual(['Escribe por qué se ajusta.']);
    await escribir('#observacion', 'Conteo físico');
    await pulsar('Guardar ingreso');
    const { tipo, documento } = servicio.movimientos()[0];
    expect([tipo, documento]).toEqual(['AJUSTE_ENTRADA', 'Conteo físico']);
    expect(presentacion('CAF-400').stock).toBe(4);
  });

  it('avisa antes de salir sin guardar', async () => {
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await agregar('ARR-5');
    await pulsar('Cancelar');
    expect(url()).toBe('/movimientos/nuevo');
    confirmar.mockReturnValue(true);
    await pulsar('Cancelar');
    expect(url()).toBe('/movimientos');
    expect(servicio.movimientos()[0].numero).toBe(482);
  });
});
