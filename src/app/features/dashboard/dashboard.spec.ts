import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { Dashboard, escala, saludo } from './dashboard';

describe('Dashboard', () => {
  it.each([
    [0, 'Buenos días'],
    [11, 'Buenos días'],
    [12, 'Buenas tardes'],
    [18, 'Buenas tardes'],
    [19, 'Buenas noches'],
    [23, 'Buenas noches'],
  ])('a las %i h saluda «%s»', (hora, texto) => {
    expect(saludo(hora)).toBe(texto);
  });

  it.each([
    [[487.3, 305.2], 500],
    [[500], 500],
    [[500.01], 600],
    // Sin ventas el eje no queda en 0: dividir por 0 dejaría las barras sin altura válida
    [[0, 0], 100],
    [[], 100],
  ])('la escala de %j llega a %i', (totales, tope) => {
    expect(escala(totales)).toBe(tope);
  });

  it('saluda con el primer nombre y dibuja cada barra en proporción al eje', async () => {
    TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { usuario: signal({ nombres: 'Carlos Andrés' }) } },
      ],
    });
    const fixture = TestBed.createComponent(Dashboard);
    await fixture.whenStable();
    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('h1')?.textContent).toMatch(/, Carlos$/);
    // Sáb 18: $487.30 sobre un eje de $500
    const ultima = [...html.querySelectorAll<HTMLElement>('.barra')].at(-1)!;
    expect(parseFloat(ultima.style.height)).toBeCloseTo(97.46);
    // El lector de pantalla lee el día junto a su total
    expect(html.querySelector('.barras li')?.textContent).toContain('$305.20');
    // La misma cuenta que Stock: 4 bajo el mínimo y 2 sin nada
    const stock = [...html.querySelectorAll('.kpi')].at(-1)?.textContent?.replace(/\s+/g, ' ');
    expect(stock).toContain('Productos con stock bajo62 sin stock');
    expect(html.querySelector('[data-estado="LISTO"]')?.textContent).toBe('Listo');
  });
});
