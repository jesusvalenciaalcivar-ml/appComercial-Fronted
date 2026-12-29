import { TestBed } from '@angular/core/testing';
import { Paginador } from './paginador';

describe('Paginador', () => {
  // Con muchas páginas se ven la primera, la última y las vecinas de la actual
  it.each([
    [1, 214, '1 2 3 … 22'],
    [2, 214, '1 2 3 … 22'],
    [10, 214, '1 … 9 10 11 … 22'],
    [22, 214, '1 … 20 21 22'],
    [1, 23, '1 2 3'],
    [1, 15, '1 2'],
    [1, 4, '1'],
  ])('en la página %i de %i filas muestra: %s', async (pagina, total, esperado) => {
    const fixture = TestBed.createComponent(Paginador);
    fixture.componentRef.setInput('pagina', pagina);
    fixture.componentRef.setInput('total', total);
    fixture.componentRef.setInput('nombre', 'productos');
    await fixture.whenStable();
    const html: HTMLElement = fixture.nativeElement;
    const numeros = [...html.querySelectorAll('nav span, nav button')].map((e) =>
      e.textContent!.trim(),
    );
    expect(numeros.filter(Boolean).join(' ')).toBe(esperado);
    expect(html.querySelector('[aria-current]')?.textContent?.trim()).toBe(String(pagina));
  });
});
