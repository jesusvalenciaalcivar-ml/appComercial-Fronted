import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ProductosService } from '../../../shared/productos/productos.service';
import { Productos } from './productos';

describe('Productos', () => {
  let fixture: ComponentFixture<Productos>;
  let html: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [Productos], providers: [provideRouter([])] });
    fixture = TestBed.createComponent(Productos);
    await fixture.whenStable();
    html = fixture.nativeElement;
  });

  const texto = (elemento: Element | null | undefined) =>
    elemento?.textContent?.replace(/\s+/g, ' ').trim();
  const nombres = () => [...html.querySelectorAll('.producto strong')].map((e) => e.textContent);
  const fila = (nombre: string) =>
    [...html.querySelectorAll('tbody tr')].find((tr) => tr.textContent!.includes(nombre));
  const resumen = () => texto(html.querySelector('footer p'));
  const pulsar = async (selector: string, contenido = '') => {
    [...html.querySelectorAll<HTMLElement>(selector)]
      .find((boton) => boton.textContent!.includes(contenido))!
      .click();
    await fixture.whenStable();
  };
  const buscar = async (valor: string) => {
    const campo = html.querySelector<HTMLInputElement>('.buscar input')!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const elegir = async (nombre: string, valor: string) => {
    const lista = html.querySelector<HTMLSelectElement>(`select[aria-label="${nombre}"]`)!;
    lista.value = valor;
    lista.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  };

  it('la primera página sale como en el diseño', () => {
    expect(texto(html.querySelector('.subtitulo'))).toBe('24 productos · 27 presentaciones');
    const filas = [...html.querySelectorAll('tbody tr')].map((tr) =>
      [...tr.querySelectorAll('td')]
        .slice(1, 7)
        .map((td) => texto(td))
        .join(' | '),
    );
    expect(filas).toEqual([
      'Queso frescoPor libra | Lácteos y quesos | Don Diego | $2.50 | 18,5 lb | Oferta',
      'Queso mozzarellaBloque 500 g | Lácteos y quesos | Don Diego | $3.80 | 24 und | ',
      'Leche enteraFunda 1 L | Lácteos y quesos | Lácteos del Valle | $1.05 | 96 und | ',
      'Yogur de moraBotella 1 L | Lácteos y quesos | Lácteos del Valle | $2.20 | 30 und | Oferta',
      'Arroz blancoFunda 5 lb | Víveres | Granos del Litoral | $3.75 | 60 und | ',
      'Aceite vegetalBotella 1 L | Víveres | La Campiña | $2.85 | 42 und | Oferta',
      'Azúcar blancaFunda 2 kg | Víveres | Granos del Litoral | $2.10 | 38 und | ',
      'Huevos de granjaCubeta 30 u | Víveres | Doña Rosa | $4.50 | 12 und , stock bajo | ',
      'MantequillaBarra 250 g | Lácteos y quesos | Lácteos del Valle | $2.35 | 4 und , stock bajo | ',
      'Pan de moldeFunda 500 g | Panadería | Panificadora Manabí | $1.90 | 20 und | ',
    ]);
    expect(resumen()).toBe('Mostrando 1–10 de 23 productos');
  });

  it.each([
    ['QUESO', ['Queso fresco', 'Queso mozzarella']],
    ['azucar', ['Azúcar blanca']],
    // El SKU de una presentación que no es la que se ve en la fila
    ['qso-b2', ['Queso fresco']],
    ['nada', []],
  ])('buscar «%s» encuentra %j', async (valor, esperados) => {
    await buscar(valor);
    expect(nombres()).toEqual(esperados);
  });

  it('la categoría principal incluye a las que tiene dentro, y se combina con la marca', async () => {
    await elegir('Categoría', 'c1');
    expect(nombres().length).toBe(5);
    await elegir('Marca', 'm1');
    expect(nombres()).toEqual(['Queso fresco', 'Queso mozzarella']);
  });

  it('muestra los nombres nuevos de la categoría y de la marca', async () => {
    const servicio = TestBed.inject(ProductosService);
    servicio.guardarCategoria({ id: 'c1', nombre: 'Del ordeño', padreId: null, activa: true });
    servicio.guardarMarca({ id: 'm1', nombre: 'Don Diego Oro', activa: true });
    await fixture.whenStable();
    expect(texto(fila('Queso fresco'))).toContain('Del ordeñoDon Diego Oro');
    await elegir('Categoría', 'c1');
    expect(nombres().length).toBe(5);
  });

  it('«Solo con stock bajo» muestra los 6 que cuenta el Dashboard', async () => {
    await pulsar('.filtro', 'Solo con stock bajo');
    expect(nombres()).toEqual([
      'Huevos de granja',
      'Mantequilla',
      'Harina de trigo',
      'Café molido',
      'Jugo de naranja',
      'Limón sutil',
    ]);
  });

  it('al desactivar uno lo dice y se puede deshacer', async () => {
    fila('Queso fresco')!.querySelector<HTMLInputElement>('[role=switch]')!.click();
    await fixture.whenStable();
    expect(fila('Queso fresco')).toBeUndefined();
    expect(texto(html.querySelector('[role=status]'))).toBe(
      '«Queso fresco» quedó inactivo. Deshacer',
    );

    await pulsar('[role=status] button');
    expect(nombres()[0]).toBe('Queso fresco');
    expect(html.querySelector('[role=status] button')).toBeNull();

    await elegir('Estado', 'inactivos');
    expect(nombres()).toEqual(['Manjar de leche']);
  });
});
