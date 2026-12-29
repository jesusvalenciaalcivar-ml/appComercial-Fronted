import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Clientes } from './clientes';

describe('Clientes', () => {
  let harness: RouterTestingHarness;
  let html: HTMLElement;

  async function abrir(ruta = '/clientes') {
    // jsdom todavía no sabe abrir ventanas <dialog>
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'clientes', component: Clientes }])],
    });
    harness = await RouterTestingHarness.create(ruta);
    html = harness.routeNativeElement!;
  }

  const texto = (elemento: Element | null | undefined) =>
    elemento?.textContent?.replace(/\s+/g, ' ').trim();
  const ventana = () => html.querySelector('dialog')!;
  const filas = () =>
    [...html.querySelectorAll('tbody tr')].map((tr) =>
      [...tr.querySelectorAll('td')]
        .slice(0, 7)
        .map((td) => texto(td))
        .join(' | '),
    );
  const nombres = () => [...html.querySelectorAll('.producto strong')].map((e) => texto(e));
  const cambiar = async (selector: string, valor: string) => {
    const campo = html.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    campo.value = valor;
    campo.dispatchEvent(new Event(campo instanceof HTMLSelectElement ? 'change' : 'input'));
    await harness.fixture.whenStable();
  };

  it('empieza por el que más ha comprado', async () => {
    await abrir();
    expect(filas().slice(0, 5)).toEqual([
      'ACAndrea Cedeñoandrea.cedeno@example.com | 098 220 1187 | 21 | $412.90 | $19.66 | Hoy | Activo',
      'RMRosa Macíasrosa.macias@example.com | 099 118 6350 | 21 | $356.20 | $16.96 | Hoy | Activo',
      'DLDiana Loordiana.loor@example.com | 098 330 9921 | 17 | $301.15 | $17.71 | Hoy | Activo',
      'TMTeresa Moreirateresa.moreira@example.com | 099 554 3018 | 17 | $268.45 | $15.79 | Hoy | Activo',
      'MLMaría José López Veramaria.lopez@example.com | 098 765 4321 | 14 | $236.40 | $16.89 | Hoy | Activo',
    ]);
    expect(texto(html.querySelector('app-paginador p'))).toBe('Mostrando 1–10 de 16 clientes');
  });

  it('quien no ha comprado sale con rayas, sin dividir entre cero', async () => {
    await abrir();
    await cambiar('.buscar input', 'lucia');
    expect(filas()).toEqual([
      'LQLucía Quirozlucia.quiroz@example.com | 097 602 8814 | 0 | $0.00 | — | — | Activo',
    ]);
  });

  it.each([
    ['MARIA jose', ['María José López Vera']],
    ['rosa.macias@', ['Rosa Macías']],
    ['099 870', ['Ricardo Bravo']],
    ['0998701123', ['Ricardo Bravo']],
    ['nadie', []],
  ])('buscar «%s» encuentra %j', async (valor, esperados) => {
    await abrir();
    await cambiar('.buscar input', valor);
    expect(nombres()).toEqual(esperados);
  });

  it('ordena y filtra por cuándo se registraron', async () => {
    await abrir();
    await cambiar('[aria-label="Ordenar"]', 'nombre');
    expect(nombres().slice(0, 3)).toEqual(['Andrea Cedeño', 'Diana Loor', 'Freddy Párraga']);
    await cambiar('[aria-label="Ordenar"]', 'ultimo');
    await cambiar('.buscar input', 'ci');
    // Los de hoy primero, luego Patricio (hace 5 días) y al final quien no tiene ninguno
    expect(nombres()).toEqual(['Jorge Alcívar', 'Rosa Macías', 'Patricio Vinces', 'Lucía Quiroz']);
    await cambiar('.buscar input', '');
    const opciones = html.querySelector<HTMLSelectElement>('select')!.options;
    expect(texto(opciones[1])).toBe('Registrados este mes');
    await cambiar('[aria-label="Cuándo se registraron"]', opciones[1].value);
    expect(nombres()).toContain('Lucía Quiroz');
    expect(nombres()).not.toContain('Rosa Macías');
  });

  it('cada cliente conserva su color al ordenar de otra forma', async () => {
    await abrir();
    const color = () =>
      [...html.querySelectorAll('tbody tr')]
        .find((tr) => tr.textContent!.includes('Diana Loor'))!
        .querySelector<HTMLElement>('.avatar')!.dataset['tono'];
    const antes = color();
    await cambiar('[aria-label="Ordenar"]', 'nombre');
    expect(color()).toBe(antes);
  });

  it('el ojito muestra sus datos y sus pedidos de hoy', async () => {
    await abrir();
    html.querySelector<HTMLButtonElement>('[aria-label="Ver a Diana Loor"]')!.click();
    await harness.fixture.whenStable();
    expect(ventana().open).toBe(true);
    expect(texto(ventana().querySelector('dl'))).toContain('$301.15 en 17 pedidos');
    const pedidos = [...ventana().querySelectorAll('li')].map((li) => texto(li));
    expect(pedidos.length).toBe(2);
    expect(pedidos[0]).toMatch(/^#1056 ?09:30 ?Entregado/);
    expect(ventana().querySelector('li a')!.getAttribute('href')).toBe('/pedidos/1056');
    ventana().querySelector<HTMLButtonElement>('footer button')!.click();
    expect(ventana().open).toBe(false);
  });

  it('«Ver perfil», en un pedido, abre a ese cliente', async () => {
    await abrir('/clientes?cliente=c14');
    expect(ventana().open).toBe(true);
    expect(texto(ventana().querySelector('h2'))).toBe('Silvia Andrade');
    expect(texto(ventana().querySelector('li'))).toBe('Hoy no ha hecho ninguno.');
  });

  it('con un cliente que no existe no abre nada', async () => {
    await abrir('/clientes?cliente=otro');
    expect(ventana().open).toBeFalsy();
  });
});
