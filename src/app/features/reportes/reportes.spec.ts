import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Reporte, agrupar, fechasDe, tope, totales } from './reporte';
import { Reportes } from './reportes';

describe('Reportes', () => {
  // El día del diseño: los datos de ejemplo salen con sus mismos números
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 9, 19, 12), toFake: ['Date'] });
  });
  afterEach(() => vi.useRealTimers());

  describe('la pantalla', () => {
    let fixture: ComponentFixture<Reportes>;
    let html: HTMLElement;

    beforeEach(async () => {
      fixture = TestBed.createComponent(Reportes);
      await fixture.whenStable();
      html = fixture.nativeElement;
    });

    const texto = (elemento: Element | null | undefined) =>
      elemento?.textContent?.replace(/\s+/g, ' ').trim();
    const textos = (selector: string) =>
      [...html.querySelectorAll(selector)].map((elemento) => texto(elemento));
    const elegir = async (nombre: string) => {
      [...html.querySelectorAll('button')].find((boton) => texto(boton) === nombre)!.click();
      await fixture.whenStable();
    };
    const cambiar = async (valor: string) => {
      const campo = html.querySelector<HTMLSelectElement>('[aria-label="Fechas"]')!;
      campo.value = valor;
      campo.dispatchEvent(new Event('change'));
      await fixture.whenStable();
    };

    it('este mes muestra los números del diseño', () => {
      expect(texto(html.querySelector('.subtitulo'))).toBe(
        'octubre 2026 · del 1 al 19 · Todas las sucursales',
      );
      expect(textos('.valor')).toEqual(['$6,332.80', '$1,678.19', '417', '$15.19']);
      const [ventas, margen, pedidos, ticket] = textos('.nota');
      expect(ventas).toMatch(/^\+\d+% vs\. 1–19 sept$/);
      expect(margen).toBe('Margen 26,5%');
      expect(pedidos).toMatch(/^\+\d+ vs\./);
      // Subieron las ventas, pero cada pedido fue más pequeño
      expect(ticket).toMatch(/^-\$0\.\d\d vs\./);
      expect(html.querySelectorAll('.nota')[3].classList).toContain('rojo');
      expect(textos('tbody tr')).toEqual([
        '1Queso fresco312 lb$742.40',
        '2Leche entera486 und$510.30',
        '3Arroz blanco 5 lb121 und$453.75',
        '4Huevos cubeta 30 u88 und$396.00',
        '5Aceite vegetal 1 L104 und$281.20',
      ]);
      expect(textos('.partes li')).toEqual([
        'Contra entrega46%',
        'Transferencia31%',
        'Tarjeta23%',
        'Domicilio64%',
        'Retiro en local36%',
      ]);
    });

    it('el gráfico tiene un punto por día y cambia al agrupar', async () => {
      expect(textos('.eje span')).toEqual(['$600', '$450', '$300', '$150', '$0']);
      expect(textos('.abajo').filter(Boolean)).toEqual(['1 oct', '6 oct', '11 oct', '16 oct']);
      expect(html.querySelectorAll('.lienzo li').length).toBe(19);
      expect(textos('.monto').at(-1)).toBe('19 oct · $412.80');
      await elegir('Semana');
      expect(textos('h2')).toContain('Ventas por semana');
      expect(textos('.monto').at(-1)).toBe('Semana del 19 oct · $412.80');
      await elegir('Mes');
      expect(textos('.monto')).toEqual(['oct · $6,332.80']);
      expect(html.querySelector('polyline')!.getAttribute('points')).not.toContain('NaN');
    });

    it('al cambiar las fechas cambia todo', async () => {
      await cambiar('pasado');
      expect(texto(html.querySelector('.subtitulo'))).toContain('septiembre 2026 · del 1 al 30');
      expect(texto(html.querySelector('.nota'))).toContain('vs. 1–31 ago');
      expect(html.querySelectorAll('.lienzo li').length).toBe(30);
      await cambiar('anio');
      expect(texto(html.querySelector('.subtitulo'))).toContain('19 oct 2026');
      expect(texto(html.querySelector('.nota'))).toContain('2025');
      await elegir('Mes');
      expect(html.querySelectorAll('.lienzo li').length).toBe(10);
    });

    it('«Ver todos» muestra el resto de los productos', async () => {
      await elegir('Ver todos');
      expect(html.querySelectorAll('tbody tr').length).toBe(10);
      await elegir('Ver menos');
      expect(html.querySelectorAll('tbody tr').length).toBe(5);
    });
  });

  it('compara con las mismas fechas de antes, aunque el mes sea más corto', () => {
    vi.setSystemTime(new Date(2027, 2, 31, 12));
    expect(fechasDe('mes')).toEqual({
      desde: '2027-03-01',
      hasta: '2027-03-31',
      antes: { desde: '2027-02-01', hasta: '2027-02-28' },
    });
    // En enero, el mes pasado es del año anterior
    vi.setSystemTime(new Date(2027, 0, 5, 12));
    expect(fechasDe('mes').antes).toEqual({ desde: '2026-12-01', hasta: '2026-12-05' });
    expect(fechasDe('pasado')).toEqual({
      desde: '2026-12-01',
      hasta: '2026-12-31',
      antes: { desde: '2026-11-01', hasta: '2026-11-30' },
    });
    expect(fechasDe('dias30')).toEqual({
      desde: '2026-12-07',
      hasta: '2027-01-05',
      antes: { desde: '2026-11-07', hasta: '2026-12-06' },
    });
    // El 29 de febrero no existe todos los años
    vi.setSystemTime(new Date(2028, 1, 29, 12));
    expect(fechasDe('anio').antes).toEqual({ desde: '2027-01-01', hasta: '2027-02-28' });
  });

  it('la semana empieza el lunes', () => {
    const dias = ['2026-10-17', '2026-10-18', '2026-10-19', '2026-10-25', '2026-10-26'].map(
      (fecha) => ({ fecha, total: 10, pedidos: 1 }),
    );
    expect(agrupar(dias, 'semana')).toEqual([
      { fecha: '2026-10-17', total: 20 },
      { fecha: '2026-10-19', total: 20 },
      { fecha: '2026-10-26', total: 10 },
    ]);
  });

  it('sin ventas no divide entre cero', () => {
    const vacio: Reporte = {
      dias: [{ fecha: '2026-10-19', total: 0, pedidos: 0 }],
      costo: 0,
      productos: [],
      metodos: { EFECTIVO: 0, TRANSFERENCIA: 0, TARJETA: 0 },
      entregas: { domicilio: 0, retiro: 0 },
    };
    expect(totales(vacio)).toEqual({ ventas: 0, pedidos: 0, ganancia: 0, margen: 0, ticket: 0 });
    expect(tope([0])).toBeGreaterThan(0);
    expect([tope([487.3]), tope([600]), tope([601]), tope([6332.8])]).toEqual([
      600, 600, 800, 8000,
    ]);
  });
});
