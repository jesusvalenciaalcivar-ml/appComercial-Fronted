import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { conDescuento, estadoDe } from '../../../shared/ofertas/oferta';
import { OfertasService } from '../../../shared/ofertas/ofertas.service';
import { ProductosService } from '../../../shared/productos/productos.service';
import { Ofertas } from './ofertas';

describe('Ofertas', () => {
  let fixture: ComponentFixture<Ofertas>;
  let html: HTMLElement;
  let servicio: OfertasService;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(Ofertas);
    servicio = TestBed.inject(OfertasService);
    await fixture.whenStable();
    html = fixture.nativeElement;
  });

  const texto = (elemento: Element | null | undefined) =>
    elemento?.textContent?.replace(/\s+/g, ' ').trim();
  const pestanas = () =>
    [...html.querySelectorAll('.pestanas button')].map((boton) => texto(boton));
  const nombres = () => [...html.querySelectorAll('h2')].map((h2) => texto(h2));
  const interruptor = (nombre: string) =>
    html.querySelector<HTMLInputElement>(`[aria-label="Oferta ${nombre} encendida"]`)!;
  const elegir = async (nombre: string) => {
    [...html.querySelectorAll<HTMLButtonElement>('.pestanas button')]
      .find((boton) => texto(boton)!.startsWith(nombre))!
      .click();
    await fixture.whenStable();
  };

  it('salen las del diseño con su estado', async () => {
    expect(pestanas()).toEqual(['Todas 5', 'Activas 3', 'Programadas 1', 'Finalizadas 1']);
    const tarjetas = [...html.querySelectorAll('li')].map((li) =>
      [
        texto(li.querySelector('h2')),
        texto(li.querySelector('.estado')),
        texto(li.querySelector('.cuerpo > p')),
        texto(li.querySelector('footer p')),
        li.querySelector('input')!.checked,
        li.querySelector('input')!.disabled,
        li.querySelector<HTMLElement>('.cartel')!.dataset['color'],
      ].join(' | '),
    );
    expect(tarjetas).toEqual([
      'Feria del queso | Activa | 15% de descuento · Porcentaje | 3 productos | true | false | rojo',
      'Despensa del mes | Activa | 10% de descuento · Porcentaje | 14 productos | true | false | azul',
      'Café de Manabí | Activa | $0.26 menos · Monto fijo | 2 productos | true | false | cafe',
      'Navidad Don Diego | Programada | 20% de descuento · Porcentaje | 22 productos | true | false | verde',
      'Fiestas de octubre | Finalizada | 5% de descuento · Porcentaje | 24 productos | false | true | gris',
    ]);
    await elegir('Programadas');
    expect(nombres()).toEqual(['Navidad Don Diego']);
  });

  it('apagar una le quita la etiqueta a sus productos, salvo a los que estén en otra', async () => {
    const idDe = (nombre: string) =>
      TestBed.inject(ProductosService)
        .productos()
        .find((producto) => producto.nombre === nombre)!.id;
    expect(servicio.enOferta().has(idDe('Queso fresco'))).toBe(true);
    interruptor('Feria del queso').click();
    interruptor('Café de Manabí').click();
    await fixture.whenStable();
    expect(servicio.enOferta().has(idDe('Queso fresco'))).toBe(false);
    // El café sigue en «Despensa del mes»
    expect(servicio.enOferta().has(idDe('Café molido'))).toBe(true);
    expect(texto(html.querySelector('.estado'))).toBe('Apagada');
    expect(pestanas()).toEqual(['Todas 5', 'Activas 1', 'Programadas 1', 'Finalizadas 1']);
    interruptor('Feria del queso').click();
    expect(servicio.enOferta().has(idDe('Queso fresco'))).toBe(true);
  });

  it('vale desde el primer minuto hasta el último, los dos incluidos', () => {
    vi.useFakeTimers({ now: new Date(2026, 9, 19, 23, 59, 30), toFake: ['Date'] });
    const oferta = servicio.ofertas()[0];
    const estado = (desde: string, hasta: string, encendida = true) =>
      estadoDe({ ...oferta, desde: `2026-10-${desde}`, hasta: `2026-10-${hasta}`, encendida });
    expect(estado('19T00:00', '19T23:59')).toBe('ACTIVA');
    expect(estado('19T23:59', '26T23:59')).toBe('ACTIVA');
    expect(estado('20T00:00', '26T23:59')).toBe('PROGRAMADA');
    expect(estado('13T00:00', '19T23:58')).toBe('FINALIZADA');
    expect(estado('20T00:00', '26T23:59', false)).toBe('APAGADA');
    expect(estado('13T00:00', '19T23:58', false)).toBe('FINALIZADA');
    vi.useRealTimers();
  });

  it.each([
    // Los precios del diseño
    ['PORCENTAJE', 15, 2.5, 2.13],
    ['PORCENTAJE', 15, 3.8, 3.23],
    ['PORCENTAJE', 15, 2.35, 2],
    ['PORCENTAJE', 15, 1.05, 0.89],
    ['PORCENTAJE', 15, 2.2, 1.87],
    ['MONTO_FIJO', 0.26, 5.2, 4.94],
    // Nunca se le debe dinero al cliente
    ['MONTO_FIJO', 3, 2.5, 0],
  ] as const)('%s de %d: $%d queda en $%d', (tipo, valor, precio, queda) => {
    expect(conDescuento(precio, { tipo, valor })).toBe(queda);
  });

  it('el lápiz abre esa oferta', () => {
    const lapiz = html.querySelector('[aria-label="Editar Feria del queso"]');
    expect(lapiz?.getAttribute('href')).toBe('/ofertas/o1');
  });
});
