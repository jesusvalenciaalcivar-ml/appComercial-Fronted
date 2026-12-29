import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../app.routes';
import { AuthService } from '../../../core/auth/auth.service';
import { ProductosService } from '../../../shared/productos/productos.service';

describe('Formulario de producto', () => {
  let harness: RouterTestingHarness;
  const autenticado = signal(true);

  // Con las rutas reales, para probar también el aviso al salir sin guardar
  async function abrir(ruta: string) {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: AuthService,
          useValue: { autenticado, usuario: signal(null), aviso: signal(null) },
        },
        provideRouter(routes),
      ],
    });
    harness = await RouterTestingHarness.create(ruta);
  }

  const pagina = () => document.querySelector<HTMLElement>('app-producto-formulario')!;
  const texto = (selector: string) =>
    pagina().querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  const campo = (selector: string) => pagina().querySelector<HTMLInputElement>(selector)!;
  const escribir = async (selector: string, valor: string) => {
    const elemento = campo(selector);
    elemento.value = valor;
    elemento.dispatchEvent(new Event(elemento.tagName === 'SELECT' ? 'change' : 'input'));
    await harness.fixture.whenStable();
  };
  const enFila = (fila: number, nombre: string) =>
    `tbody tr:nth-child(${fila}) [formControlName=${nombre}]`;
  const pulsar = async (nombre: string) => {
    [...pagina().querySelectorAll<HTMLElement>('button, a')]
      .find((e) => (e.getAttribute('aria-label') ?? e.textContent!).includes(nombre))!
      .click();
    await harness.fixture.whenStable();
  };
  const url = () => TestBed.inject(Router).url;
  const buscar = (nombre: string) =>
    TestBed.inject(ProductosService)
      .productos()
      .find((producto) => producto.nombre === nombre);
  const idDe = (nombre: string) => buscar(nombre)!.id;

  async function editar(nombre: string) {
    await abrir('/productos');
    await harness.navigateByUrl(`/productos/${idDe(nombre)}`);
  }

  beforeEach(() => autenticado.set(true));
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('al editar sale lleno, como en el diseño', async () => {
    await editar('Queso fresco');
    expect(texto('h1')).toBe('Queso fresco');
    expect(texto('.ruta')).toBe('Productos / Editar');
    const categoria = pagina().querySelector<HTMLSelectElement>('#categoria')!;
    expect(categoria.selectedOptions[0].text).toBe('Lácteos y quesos › Quesos');
    const filas = [...pagina().querySelectorAll('tbody tr')].map((tr) =>
      [...tr.querySelectorAll<HTMLInputElement>('input:not([role]), select')]
        .map((e) => (e instanceof HTMLSelectElement ? e.selectedOptions[0].textContent : e.value))
        .concat(tr.querySelector('strong')!.textContent!)
        .join(' '),
    );
    expect(filas).toEqual([
      'QSO-LB Por libra Libra 1 2.50 1.80 28%',
      'QSO-B2 Bloque 2 lb Unidad 2 4.60 3.40 26%',
    ]);
    expect(pagina().querySelectorAll('.quitar').length).toBe(2);
    expect(pagina().querySelectorAll('.principal').length).toBe(1);
  });

  it('agrega un producto nuevo y queda primero en la lista, sin stock', async () => {
    await abrir('/productos/nuevo');
    expect(texto('h1')).toBe('Nuevo producto');
    await escribir('#nombre', '  Café de Manabí ');
    await escribir('#categoria', 'c4');
    await escribir(enFila(1, 'sku'), 'CAF-MAN');
    await escribir(enFila(1, 'descripcion'), 'Funda 250 g');
    await escribir(enFila(1, 'precio'), '3,75');
    await pulsar('Guardar producto');

    expect(url()).toBe('/productos');
    expect(document.querySelector('app-productos [role=status]')?.textContent).toContain(
      '«Café de Manabí» se guardó.',
    );
    expect(TestBed.inject(ProductosService).productos()[0]).toMatchObject({
      nombre: 'Café de Manabí',
      categoriaId: 'c4',
      marcaId: null,
      activo: true,
      presentaciones: [{ sku: 'CAF-MAN', precio: 3.75, costo: null, stock: 0, activa: true }],
    });
  });

  it('sin llenar no guarda: marca los errores y lleva al primero', async () => {
    await abrir('/productos/nuevo');
    expect(pagina().querySelector('[aria-invalid]')).toBeNull();
    await pulsar('Guardar producto');
    expect(url()).toBe('/productos/nuevo');
    expect([...pagina().querySelectorAll('[aria-invalid]')].length).toBe(3);
    expect(document.activeElement).toBe(campo('#nombre'));

    await escribir('#nombre', 'Té');
    expect(texto('#error-nombre')).toBeUndefined();
  });

  it.each([
    ['sku', '', 'Escribe el SKU, como QSO-LB.'],
    ['sku', 'qso-b2', 'Ese SKU ya está en otra fila.'],
    ['sku', 'lec-1l', 'Ese SKU ya lo usa «Leche entera».'],
    ['descripcion', ' ', 'Escribe la descripción, como «Funda 1 L».'],
    ['contenido', '0', 'El contenido debe ser un número mayor que cero.'],
    ['precio', '0', 'El precio debe ser mayor que cero, como 2.50.'],
    ['precio', '-3', 'El precio debe ser mayor que cero, como 2.50.'],
    ['precio', '2.555', 'El precio debe ser mayor que cero, como 2.50.'],
    ['costo', 'abc', 'El costo debe ser un número, como 1.80, o quedar vacío.'],
  ])('no deja guardar %s = «%s»', async (nombre, valor, esperado) => {
    await editar('Queso fresco');
    // En la segunda fila, y si es el repetido en una tercera
    if (valor === 'qso-b2') {
      await pulsar('Agregar presentación');
      await escribir(enFila(3, nombre), valor);
    } else {
      await escribir(enFila(2, nombre), valor);
    }
    await pulsar('Guardar producto');
    expect(url()).not.toBe('/productos');
    expect(texto('.fila-error')).toBe(esperado);
    expect(document.activeElement?.getAttribute('formcontrolname')).toBe(nombre);
  });

  it('al cambiar las presentaciones conserva el stock de las que ya estaban', async () => {
    await editar('Queso fresco');
    await escribir(enFila(1, 'sku'), 'QSO-1LB');
    await pulsar('Quitar la presentación 2');
    expect(pagina().querySelector<HTMLButtonElement>('.boton-fila')!.disabled).toBe(true);
    await pulsar('Guardar producto');
    expect(buscar('Queso fresco')!.presentaciones).toMatchObject([
      { sku: 'QSO-1LB', stock: 18.5, minimo: 10 },
    ]);
  });

  it('el margen sigue lo que se escribe y avisa si se pierde dinero', async () => {
    await editar('Queso fresco');
    await escribir(enFila(1, 'costo'), '3');
    expect(texto('tbody tr:nth-child(1) strong.mal')).toBe('-20%');
    await escribir(enFila(1, 'costo'), '');
    expect(texto('tbody tr:nth-child(1) td:nth-child(7)')).toBe('—');
  });

  it('avisa al salir con cambios sin guardar', async () => {
    const pregunta = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await editar('Queso fresco');
    await escribir('#nombre', 'Otro');
    await pulsar('Cancelar');
    expect(url()).toBe(`/productos/${idDe('Queso fresco')}`);

    pregunta.mockReturnValue(true);
    await pulsar('Cancelar');
    expect(url()).toBe('/productos');
    expect(buscar('Otro')).toBeUndefined();
    expect(pregunta).toHaveBeenCalledTimes(2);
  });

  it('no pregunta si no hay cambios, ni si la sesión se cerró', async () => {
    const pregunta = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await editar('Queso fresco');
    await pulsar('Cancelar');
    await harness.navigateByUrl('/productos/nuevo');
    await escribir('#nombre', 'A medias');
    autenticado.set(false);
    await harness.navigateByUrl('/login').catch(() => undefined);
    expect(url()).toBe('/login');
    expect(pregunta).not.toHaveBeenCalled();
  });

  it('avisa cuáles categorías y marcas están inactivas', async () => {
    await abrir('/productos');
    const servicio = TestBed.inject(ProductosService);
    servicio.guardarCategoria({ ...servicio.categorias()[0], activa: false });
    await harness.navigateByUrl('/productos/nuevo');
    const opciones = [...pagina().querySelectorAll('option')].map((opcion) => opcion.text);
    expect(opciones.filter((opcion) => opcion.includes('(inactiva)'))).toEqual([
      'Lácteos y quesos (inactiva)',
      'Lácteos y quesos › Quesos (inactiva)',
      'Lácteos y quesos › Leches (inactiva)',
      'Lácteos y quesos › Yogures (inactiva)',
      'Cafetal Manabita (inactiva)',
    ]);
  });

  it('un producto que no existe lo dice', async () => {
    await abrir('/productos/999');
    expect(texto('h1')).toBe('No encontramos ese producto');
  });

  describe('fotos', () => {
    async function subir(archivo: File) {
      const entrada = campo('input[type=file]');
      Object.defineProperty(entrada, 'files', { value: [archivo], configurable: true });
      entrada.dispatchEvent(new Event('change'));
      await new Promise((seguir) => setTimeout(seguir));
      await harness.fixture.whenStable();
    }
    const foto = (tipo = 'image/png') => new File(['x'], 'foto.png', { type: tipo });
    const medidas = (width: number, height: number) =>
      vi.stubGlobal('createImageBitmap', async () => ({ width, height, close: () => undefined }));

    it('agrega una que sirve, y la primera es la principal', async () => {
      medidas(1000, 800);
      URL.createObjectURL = () => 'blob:foto';
      await abrir('/productos/nuevo');
      await subir(foto());
      expect(campo('.foto img').getAttribute('src')).toBe('blob:foto');
      expect(texto('.principal')).toBe('Principal');
      await pulsar('Quitar la imagen 1');
      expect(pagina().querySelector('.foto img')).toBeNull();
    });

    it.each([
      ['pequeña', 'image/png', () => medidas(1200, 799), 'mide 1200 × 799 px'],
      ['de otro formato', 'image/svg+xml', () => medidas(900, 900), 'debe ser JPG o PNG'],
      [
        'dañada',
        'image/png',
        () => vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error())),
        'no se pudo abrir',
      ],
    ])('no acepta una %s', async (_, tipo, preparar, esperado) => {
      preparar();
      await abrir('/productos/nuevo');
      await subir(foto(tipo));
      expect(pagina().querySelector('.foto img')).toBeNull();
      expect(texto('[role=alert]')).toContain(esperado);
    });
  });
});
