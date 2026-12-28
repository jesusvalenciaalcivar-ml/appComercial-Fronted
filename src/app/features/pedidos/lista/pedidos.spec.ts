import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { Pedidos } from './pedidos';

describe('Pedidos', () => {
  let fixture: ComponentFixture<Pedidos>;
  let html: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [Pedidos],
      providers: [provideRouter([]), { provide: AuthService, useValue: { usuario: signal(null) } }],
    });
    fixture = TestBed.createComponent(Pedidos);
    await fixture.whenStable();
    html = fixture.nativeElement;
  });

  const numeros = () =>
    [...html.querySelectorAll('tbody td:nth-child(2)')].map((td) => td.textContent!.trim());
  const resumen = () => html.querySelector('footer p')?.textContent?.replace(/\s+/g, ' ').trim();
  const pulsar = async (selector: string, texto: string) => {
    [...html.querySelectorAll<HTMLElement>(selector)]
      .find((boton) => boton.textContent!.includes(texto))!
      .click();
    await fixture.whenStable();
  };
  const buscar = async (texto: string) => {
    const campo = html.querySelector<HTMLInputElement>('.buscar input')!;
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const elegir = async (nombre: string, valor: string) => {
    const lista = html.querySelector<HTMLSelectElement>(`select[aria-label="${nombre}"]`)!;
    lista.value = valor;
    lista.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  };

  it('cada pestaña cuenta sus pedidos', () => {
    const cuentas = [...html.querySelectorAll('.pestanas span')].map((s) => Number(s.textContent));
    expect(cuentas).toEqual([23, 4, 1, 2, 1, 1, 12, 2]);
  });

  it('la primera página tiene los 10 pedidos del diseño, con sus totales', () => {
    const totales = [...html.querySelectorAll('td.numero')].map((td) => td.textContent!.trim());
    expect(numeros()).toEqual(
      [1065, 1064, 1063, 1062, 1061, 1058, 1057, 1056, 1055, 1054].map((n) => `#${n}`),
    );
    expect(totales).toEqual(
      '$31.75 $8.90 $12.45 $24.30 $6.80 $17.61 $15.20 $22.05 $9.60 $11.35'.split(' '),
    );
    expect(resumen()).toBe('Mostrando 1–10 de 23 pedidos');
  });

  it('la última página muestra los que quedan y no deja avanzar más', async () => {
    await pulsar('footer button', '3');
    expect(resumen()).toBe('Mostrando 21–23 de 23 pedidos');
    expect(numeros()).toEqual(['#1043', '#1042', '#1041']);
    expect(html.querySelector<HTMLButtonElement>('[aria-label="Página siguiente"]')!.disabled).toBe(
      true,
    );
  });

  it('al filtrar vuelve a la página 1', async () => {
    await pulsar('footer button', '3');
    await pulsar('.pestanas button', 'Pendientes');
    expect(numeros()).toEqual(['#1065', '#1063', '#1061', '#1049']);
    expect(resumen()).toBe('Mostrando 1–4 de 4 pedidos');
  });

  it.each([
    ['#1058', ['#1058']],
    ['jose lopez', ['#1058', '#1045']],
    ['CEDEÑO', ['#1062', '#1050']],
    ['0987654321', ['#1058', '#1045']],
  ])('buscar «%s» encuentra %j', async (texto, esperados) => {
    await buscar(texto);
    expect(numeros()).toEqual(esperados);
  });

  it('combina los filtros de pago y de entrega', async () => {
    await elegir('Método de pago', 'TRANSFERENCIA');
    await elegir('Tipo de entrega', 'RETIRO');
    expect(numeros()).toEqual(['#1061', '#1049', '#1046', '#1041']);
  });

  it('sin resultados lo dice y no muestra páginas', async () => {
    await buscar('nadie');
    expect(html.querySelector('.vacio')?.textContent).toContain('Ningún pedido coincide');
    expect(html.querySelector('footer')).toBeNull();
  });

  it('la casilla de arriba marca solo los pedidos de la página', async () => {
    const casillas = () => [...html.querySelectorAll<HTMLInputElement>('td input')];
    const todos = html.querySelector<HTMLInputElement>('th input')!;
    todos.click();
    await fixture.whenStable();
    expect(casillas().every((casilla) => casilla.checked)).toBe(true);

    // Al quitar uno, la de arriba deja de estar marcada
    casillas()[0].click();
    await fixture.whenStable();
    expect(todos.checked).toBe(false);

    await pulsar('footer button', '2');
    expect(casillas().some((casilla) => casilla.checked)).toBe(false);
  });
});
