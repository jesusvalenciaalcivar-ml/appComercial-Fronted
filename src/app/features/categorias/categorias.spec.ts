import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProductosService } from '../../shared/productos/productos.service';
import { Categorias } from './categorias';

describe('Categorías y marcas', () => {
  let fixture: ComponentFixture<Categorias>;
  let html: HTMLElement;
  let servicio: ProductosService;

  beforeEach(async () => {
    // jsdom todavía no sabe abrir ventanas <dialog>
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
      this.querySelector('input')?.focus();
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
    fixture = TestBed.createComponent(Categorias);
    servicio = TestBed.inject(ProductosService);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    html = fixture.nativeElement;
  });
  afterEach(() => vi.restoreAllMocks());

  const texto = (elemento: Element | null | undefined) =>
    elemento?.textContent?.replace(/\s+/g, ' ').trim();
  const ventana = () => html.querySelector('dialog')!;
  const nombres = () => [...html.querySelectorAll('.nombre')].map((e) => e.textContent);
  const elemento = (nombre: string) =>
    [...html.querySelectorAll('li')]
      .filter((li) => li.querySelector('.nombre')?.textContent === nombre)
      .at(-1)!;
  const interruptor = (nombre: string) =>
    html.querySelector<HTMLInputElement>(`[aria-label="${nombre} activa"]`)!;
  const pulsar = async (nombre: string, dentro: Element = html) => {
    [...dentro.querySelectorAll<HTMLElement>('button')]
      .find((boton) => (boton.getAttribute('aria-label') ?? texto(boton)) === nombre)!
      .click();
    await fixture.whenStable();
  };
  const escribir = async (selector: string, valor: string) => {
    const campo = ventana().querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    if (campo instanceof HTMLSelectElement) {
      campo.selectedIndex = [...campo.options].findIndex((opcion) => opcion.text === valor);
      campo.dispatchEvent(new Event('change'));
    } else {
      campo.value = valor;
      campo.dispatchEvent(new Event('input'));
    }
    await fixture.whenStable();
  };
  const arrastrar = async (nombre: string, hasta: string) => {
    const evento = (tipo: string) => new Event(tipo, { bubbles: true, cancelable: true });
    elemento(nombre).dispatchEvent(evento('dragstart'));
    const encima = evento('dragover');
    elemento(hasta).querySelector('.fila')!.dispatchEvent(encima);
    await fixture.whenStable();
    const marcada = texto(html.querySelector('.destino .nombre'));
    // El navegador solo deja soltar donde se aceptó pasar por encima
    if (encima.defaultPrevented) {
      elemento(hasta).querySelector('.fila')!.dispatchEvent(evento('drop'));
    }
    elemento(nombre).dispatchEvent(evento('dragend'));
    await fixture.whenStable();
    expect(html.querySelector('.destino')).toBeNull();
    return marcada;
  };

  it('muestra las categorías y las marcas del diseño, con sus productos', () => {
    const filas = [...html.querySelectorAll('.fila')].map(
      (fila) => `${texto(fila.querySelector('.nombre'))}: ${texto(fila.querySelector('.cuenta'))}`,
    );
    expect(filas).toEqual([
      'Lácteos y quesos: 6 productos',
      'Quesos: 2 productos',
      'Leches: 1 producto',
      'Yogures: 1 producto',
      'Víveres: 10 productos',
      'Granos: 4 productos',
      'Aceites: 1 producto',
      'Bebidas: 2 productos',
      'Panadería: 3 productos',
      'Frutas y verduras: 3 productos',
    ]);
    // Ningún producto se queda sin contar
    expect(6 + 10 + 2 + 3 + 3).toBe(servicio.productos().length);
    expect([...html.querySelectorAll('tbody tr')].map((tr) => texto(tr))).toEqual([
      'Don Diego2',
      'Lácteos del Valle4',
      'Granos del Litoral5',
      'La Campiña2',
      'Doña Rosa1',
      'Panificadora Manabí3',
      'Cafetal Manabita1',
    ]);
    expect(interruptor('Cafetal Manabita').checked).toBe(false);
  });

  it('la flecha esconde y muestra las de adentro', async () => {
    await pulsar('Subcategorías de Víveres');
    expect(nombres()).not.toContain('Granos');
    expect(nombres()).toContain('Quesos');
    await pulsar('Subcategorías de Víveres');
    expect(nombres()).toContain('Granos');
  });

  describe('arrastrar', () => {
    it('hacia abajo y hacia arriba deja la categoría donde se suelta', async () => {
      expect(await arrastrar('Lácteos y quesos', 'Bebidas')).toBe('Bebidas');
      const principales = () => servicio.arbol().map(({ categoria }) => categoria.nombre);
      expect(principales()).toEqual([
        'Víveres',
        'Bebidas',
        'Lácteos y quesos',
        'Panadería',
        'Frutas y verduras',
      ]);
      await arrastrar('Frutas y verduras', 'Víveres');
      expect(principales()[0]).toBe('Frutas y verduras');
      // Las de adentro se van con su principal
      expect(nombres().slice(5, 9)).toEqual(['Lácteos y quesos', 'Quesos', 'Leches', 'Yogures']);
    });

    it('una subcategoría se ordena entre sus hermanas, pero no pasa a otra categoría', async () => {
      await arrastrar('Yogures', 'Quesos');
      expect(nombres().slice(1, 4)).toEqual(['Yogures', 'Quesos', 'Leches']);
      const antes = nombres();
      expect(await arrastrar('Quesos', 'Granos')).toBeUndefined();
      expect(await arrastrar('Quesos', 'Bebidas')).toBeUndefined();
      expect(nombres()).toEqual(antes);
    });
  });

  it('sin arrastrar, el orden se cambia en la ventana', async () => {
    await pulsar('Editar Panadería');
    expect(texto(ventana().querySelector('#posicion option:checked'))).toBe('4 de 5');
    await escribir('#posicion', '1 de 5');
    await pulsar('Guardar', ventana());
    expect(nombres()[0]).toBe('Panadería');
  });

  it('agrega una categoría dentro de otra, al final y sin productos', async () => {
    await pulsar('Nueva categoría');
    expect(texto(ventana().querySelector('h2'))).toBe('Nueva categoría');
    expect(document.activeElement?.id).toBe('nombre');
    await escribir('#nombre', '  Mantequillas ');
    await escribir('#padre', 'Lácteos y quesos');
    await pulsar('Guardar', ventana());
    expect(ventana().open).toBe(false);
    expect(texto(html.querySelector('[role=status]'))).toBe('«Mantequillas» se guardó.');
    expect(nombres().slice(0, 5)).toEqual([
      'Lácteos y quesos',
      'Quesos',
      'Leches',
      'Yogures',
      'Mantequillas',
    ]);
    expect(texto(elemento('Mantequillas').querySelector('.cuenta'))).toBe('0 productos');
  });

  it('al cambiar el nombre conserva su lugar, sus productos y si está activa', async () => {
    interruptor('Leches').click();
    await fixture.whenStable();
    await pulsar('Editar Leches');
    await escribir('#nombre', 'Leches y bebidas');
    await pulsar('Guardar', ventana());
    expect(nombres()[2]).toBe('Leches y bebidas');
    expect(texto(elemento('Leches y bebidas').querySelector('.cuenta'))).toBe('1 producto');
    expect(interruptor('Leches y bebidas').checked).toBe(false);
  });

  it('una subcategoría se puede pasar a otra; una con subcategorías no', async () => {
    await pulsar('Editar Aceites');
    await escribir('#padre', 'Lácteos y quesos');
    expect(ventana().querySelector('#posicion')).toBeNull();
    await pulsar('Guardar', ventana());
    expect(nombres().slice(3, 7)).toEqual(['Yogures', 'Aceites', 'Víveres', 'Granos']);

    await pulsar('Editar Víveres');
    expect(ventana().querySelector('#padre')).toBeNull();
  });

  it('se puede abrir otra ventana justo después de cerrar una', async () => {
    await pulsar('Editar Leches');
    await pulsar('Cancelar', ventana());
    await pulsar('Editar Frutas y verduras');
    // El navegador avisa del primer cierre cuando la segunda ya está abierta
    ventana().dispatchEvent(new Event('close'));
    await fixture.whenStable();
    expect(ventana().querySelector<HTMLInputElement>('#nombre')!.value).toBe('Frutas y verduras');
    expect(texto(ventana().querySelector('#padre option:checked'))).toBe('Ninguna, es principal');
    expect(texto(ventana().querySelector('#posicion option:checked'))).toBe('5 de 5');
    await pulsar('Cancelar', ventana());
    await pulsar('Nueva marca');
    expect(ventana().querySelector<HTMLInputElement>('#nombre')!.value).toBe('');
    expect(ventana().querySelector('select')).toBeNull();
  });

  it.each([
    ['Nueva categoría', '  ', 'Escribe el nombre.'],
    ['Nueva categoría', 'viveres', 'Ese nombre ya existe.'],
    ['Nueva marca', 'DON DIEGO', 'Ese nombre ya existe.'],
  ])('%s: no guarda «%s»', async (boton, nombre, esperado) => {
    await pulsar(boton);
    await escribir('#nombre', nombre);
    expect(ventana().querySelector('.error')).toBeNull();
    await pulsar('Guardar', ventana());
    expect(ventana().open).toBe(true);
    expect(texto(ventana().querySelector('.error'))).toBe(esperado);
    await escribir('#nombre', 'Otro');
    expect(ventana().querySelector('.error')).toBeNull();
  });

  it('al apagar una principal se apagan las de adentro, y al volver quedan como estaban', async () => {
    interruptor('Leches').click();
    interruptor('Lácteos y quesos').click();
    await fixture.whenStable();
    expect(interruptor('Quesos').checked).toBe(false);
    expect(interruptor('Quesos').disabled).toBe(true);

    interruptor('Lácteos y quesos').click();
    await fixture.whenStable();
    expect(interruptor('Quesos').checked).toBe(true);
    expect(interruptor('Leches').checked).toBe(false);
  });

  describe('eliminar', () => {
    const botones = () => [...ventana().querySelectorAll('button')].map((boton) => texto(boton));

    it.each([
      ['Víveres', 'Tiene 10 productos: no se puede eliminar, solo desactivar.'],
      ['Yogures', 'Tiene 1 producto: no se puede eliminar, solo desactivar.'],
      ['Doña Rosa', 'Tiene 1 producto: no se puede eliminar, solo desactivar.'],
    ])('no deja con «%s», que tiene productos', async (nombre, esperado) => {
      await pulsar(`Editar ${nombre}`);
      expect(botones()).toEqual(['Cancelar', 'Guardar']);
      expect(texto(ventana().querySelector('.suave'))).toBe(esperado);
    });

    it('una vacía se elimina después de confirmar', async () => {
      const pregunta = vi.spyOn(window, 'confirm').mockReturnValue(false);
      await pulsar('Nueva marca');
      await escribir('#nombre', 'De paso');
      await pulsar('Guardar', ventana());
      await pulsar('Editar De paso');
      await pulsar('Eliminar', ventana());
      expect(servicio.marcas().some(({ nombre }) => nombre === 'De paso')).toBe(true);

      pregunta.mockReturnValue(true);
      await pulsar('Eliminar', ventana());
      expect(servicio.marcas().length).toBe(7);
      expect(ventana().open).toBe(false);
      expect(texto(html.querySelector('[role=status]'))).toBe('«De paso» se eliminó.');
    });

    it('una principal vacía con subcategorías tampoco se elimina', async () => {
      servicio.guardarCategoria({ id: 'x1', nombre: 'Hogar', padreId: null, activa: true });
      servicio.guardarCategoria({ id: 'x2', nombre: 'Cocina', padreId: 'x1', activa: true });
      await fixture.whenStable();
      await pulsar('Editar Hogar');
      expect(texto(ventana().querySelector('.suave'))).toContain('primero elimina o mueve');
      ventana().close();
      await fixture.whenStable();

      vi.spyOn(window, 'confirm').mockReturnValue(true);
      await pulsar('Editar Cocina');
      await pulsar('Eliminar', ventana());
      expect(nombres()).not.toContain('Cocina');
      await pulsar('Editar Hogar');
      expect(botones()).toEqual(['Eliminar', 'Cancelar', 'Guardar']);
    });
  });
});
