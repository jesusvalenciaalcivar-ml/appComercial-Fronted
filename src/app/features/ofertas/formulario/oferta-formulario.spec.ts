import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../app.routes';
import { AuthService } from '../../../core/auth/auth.service';
import { haceDias } from '../../../shared/fecha';
import { OfertasService } from '../../../shared/ofertas/ofertas.service';
import { ProductosService } from '../../../shared/productos/productos.service';

describe('Formulario de oferta', () => {
  let harness: RouterTestingHarness;
  let servicio: OfertasService;

  // Con las rutas reales, para probar también el aviso al salir sin guardar
  async function abrir(ruta = '/ofertas/nueva') {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: AuthService,
          useValue: { autenticado: signal(true), usuario: signal(null), aviso: signal(null) },
        },
        provideRouter(routes),
      ],
    });
    servicio = TestBed.inject(OfertasService);
    harness = await RouterTestingHarness.create(ruta);
    document.body.append(harness.fixture.nativeElement);
  }
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const pagina = () => document.querySelector<HTMLElement>('app-oferta-formulario')!;
  const texto = (elemento: Element | null | undefined) =>
    elemento?.textContent?.replace(/\s+/g, ' ').trim();
  const errores = () =>
    [...pagina().querySelectorAll('.error')].map((error) => texto(error)).filter(Boolean);
  const avisos = () => [...pagina().querySelectorAll('.cruce')].map((aviso) => texto(aviso));
  const url = () => TestBed.inject(Router).url;
  const campo = (selector: string) => pagina().querySelector<HTMLInputElement>(selector)!;
  const escribir = async (selector: string, valor: string) => {
    const elemento = campo(selector);
    elemento.value = valor;
    elemento.dispatchEvent(new Event(elemento.tagName === 'SELECT' ? 'change' : 'input'));
    await harness.fixture.whenStable();
  };
  const pulsar = async (nombre: string) => {
    [...pagina().querySelectorAll<HTMLElement>('button, a')]
      .find((e) => texto(e)!.includes(nombre))!
      .click();
    await harness.fixture.whenStable();
  };
  const idDe = (nombre: string) =>
    TestBed.inject(ProductosService)
      .productos()
      .find((producto) => producto.nombre === nombre)!.id;
  const marcar = async (...nombres: string[]) => {
    for (const nombre of nombres) campo(`#producto-${idDe(nombre)}`).click();
    await harness.fixture.whenStable();
  };
  const fila = (nombre: string) =>
    texto(campo(`#producto-${idDe(nombre)}`).closest('tr')!.lastElementChild);

  it('publica la oferta del diseño y sus productos quedan con la etiqueta', async () => {
    await abrir();
    await escribir('#nombre', ' Semana de lácteos ');
    await escribir('#valor', '15');
    await escribir('[aria-label="Categoría"]', 'c1');
    expect([...pagina().querySelectorAll('tbody strong')].map((e) => texto(e))).toEqual([
      ...['Queso fresco', '$2.13', 'Queso mozzarella', '$3.23', 'Leche entera', '$0.89'],
      ...['Yogur de mora', '$1.87', 'Mantequilla', '$2.00'],
    ]);
    await marcar('Queso mozzarella', 'Mantequilla');
    expect(texto(pagina().querySelector('.dato'))).toBe('2 seleccionados');
    // Los elegidos no se pierden al cambiar el filtro
    await escribir('[aria-label="Buscar producto"]', 'zapatos');
    expect(texto(pagina().querySelector('.dato'))).toBe('2 seleccionados');

    const previa = texto(pagina().querySelector('.telefono'));
    expect(previa).toContain('Semana de lácteos15% de descuento');
    expect(previa).toContain('-15%Queso mozzarella$3.80$3.23 /und');

    await escribir('#desde', `${haceDias(0)}T00:00`);
    await pulsar('Publicar oferta');
    expect(url()).toBe('/ofertas');
    expect(texto(document.querySelector('app-ofertas .hecho'))).toBe(
      '«Semana de lácteos» ya está activa.',
    );
    expect(servicio.ofertas()[0]).toMatchObject({
      nombre: 'Semana de lácteos',
      tipo: 'PORCENTAJE',
      valor: 15,
      desde: `${haceDias(0)}T00:00`,
      hasta: `${haceDias(-7)}T23:59`,
      encendida: true,
      enInicio: true,
      productoIds: [idDe('Queso mozzarella'), idDe('Mantequilla')],
    });
    expect(servicio.enOferta().has(idDe('Mantequilla'))).toBe(true);
  });

  it('dice qué falta y lleva el cursor al primer error', async () => {
    await abrir();
    await pulsar('Publicar oferta');
    expect(errores()).toEqual([
      'Escribe el nombre de la oferta.',
      'Escribe cuánto se descuenta, como 15.',
      'Elige al menos un producto.',
    ]);
    expect(document.activeElement?.id).toBe('nombre');
    await escribir('#nombre', 'Prueba');
    await marcar('Leche entera');

    await escribir('#valor', '100');
    expect(errores()).toEqual(['Debe ser menos de 100 %.']);
    // 99,9 % de $1.05 redondea a cero
    await escribir('#valor', '99,9');
    expect(errores()).toEqual(['Con ese descuento, «Leche entera» quedaría en $0.00.']);
    await pulsar('Monto fijo');
    await escribir('#valor', '1.05');
    expect(errores()).toEqual(['Con ese descuento, «Leche entera» quedaría en $0.00.']);
    await escribir('#valor', '0,05');
    expect(errores()).toEqual([]);
    expect(fila('Leche entera')).toBe('$1.00');

    await escribir('#hasta', campo('#desde').value);
    expect(errores()).toEqual(['Debe terminar después de empezar.']);
    await escribir('#desde', `${haceDias(5)}T00:00`);
    await escribir('#hasta', `${haceDias(1)}T23:59`);
    expect(errores()).toEqual(['La fecha en que termina ya pasó.']);
    await escribir('#hasta', '');
    expect(errores()).toEqual(['Elige cuándo empieza y cuándo termina.']);
    await pulsar('Publicar oferta');
    expect(url()).toBe('/ofertas/nueva');
    expect(servicio.ofertas().length).toBe(5);
  });

  it('avisa si un producto ya está en otra oferta, y si se cruzan las fechas', async () => {
    await abrir();
    const [anio, mes, dia] = servicio.ofertas()[0].hasta.slice(0, 10).split('-');
    // Solo lleva el año si no es este
    const hasta = `${dia}/${mes}${haceDias(0).startsWith(anio) ? '' : `/${anio}`}`;
    servicio.encender('o4', false);
    await marcar('Queso fresco');
    expect(avisos()).toEqual([
      `Queso fresco ya está en «Feria del queso» hasta el ${hasta}. ` +
        'Se cruzan las fechas: se aplicará la de mayor descuento.',
    ]);
    await escribir('#desde', `${haceDias(-4)}T00:00`);
    await marcar('Yogur de mora');
    expect(avisos()).toEqual([
      `Queso fresco y Yogur de mora ya están en «Feria del queso» hasta el ${hasta}. ` +
        'No se cruzan las fechas.',
    ]);
    // Apagada no se aplica: no hay nada que avisar
    servicio.encender('o1', false);
    await marcar('Leche entera');
    expect(avisos()).toEqual([]);
  });

  it('al editar sale llena y conserva lo que no se cambia', async () => {
    await abrir('/ofertas/o1');
    expect(texto(pagina().querySelector('h1'))).toBe('Feria del queso');
    expect(texto(pagina().querySelector('.ruta'))).toBe('Ofertas / Editar');
    expect(campo('#valor').value).toBe('15');
    // El manjar está inactivo, pero la oferta ya lo tenía
    expect(texto(pagina().querySelector('.dato'))).toBe('3 seleccionados');
    expect(texto(pagina().querySelector('tbody tr:last-child label'))).toContain('· inactivo');
    // No se avisa que está en ella misma
    expect(avisos().join()).not.toContain('Feria del queso');
    await escribir('#valor', '20');
    await pulsar('Guardar cambios');
    expect(servicio.ofertas().length).toBe(5);
    expect(servicio.ofertas()[0]).toMatchObject({ id: 'o1', valor: 20, color: 'rojo' });
  });

  it('«Crear oferta», en Lotes, llega con el producto elegido', async () => {
    await abrir();
    const id = idDe('Yogur de mora');
    await harness.navigateByUrl('/lotes');
    await harness.navigateByUrl(`/ofertas/nueva?producto=${id}`);
    expect(campo(`#producto-${id}`).checked).toBe(true);
    await harness.navigateByUrl('/ofertas');
    await harness.navigateByUrl('/ofertas/nueva?producto=inventado');
    expect(texto(pagina().querySelector('.dato'))).toBe('0 seleccionados');
  });

  it('el banner se revisa, se ve en la vista previa y se puede quitar', async () => {
    await abrir();
    const subir = async (ancho: number, alto: number) => {
      vi.stubGlobal('createImageBitmap', async () => ({ width: ancho, height: alto, close() {} }));
      const elegido = new File(['x'], 'banner.png', { type: 'image/png' });
      Object.defineProperty(campo('[type=file]'), 'files', {
        value: [elegido],
        configurable: true,
      });
      campo('[type=file]').dispatchEvent(new Event('change'));
      await new Promise((listo) => setTimeout(listo));
      await harness.fixture.whenStable();
    };
    URL.createObjectURL = () => 'blob:banner';
    await subir(1200, 400);
    expect(errores()).toEqual(['banner.png: mide 1200 × 400 px; el mínimo es 1200 × 500.']);
    expect(pagina().querySelector('.cartel img')).toBeNull();
    await subir(1200, 500);
    expect(errores()).toEqual([]);
    expect(pagina().querySelector('.cartel img')).not.toBeNull();
    // Si no se muestra en el inicio, la vista previa tampoco lo enseña
    campo('[role=switch]').click();
    await harness.fixture.whenStable();
    expect(pagina().querySelector('.cartel')).toBeNull();
    await pulsar('Quitar el banner');
    expect(pagina().querySelector('.banner img')).toBeNull();
  });

  it('avisa antes de salir sin guardar', async () => {
    await abrir();
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await marcar('Leche entera');
    await pulsar('Cancelar');
    expect(url()).toBe('/ofertas/nueva');
    confirmar.mockReturnValue(true);
    await pulsar('Cancelar');
    expect(url()).toBe('/ofertas');
  });

  it('una que no existe lo dice', async () => {
    await abrir('/ofertas/otra');
    expect(texto(pagina().querySelector('h1'))).toBe('No encontramos esa oferta');
  });
});
