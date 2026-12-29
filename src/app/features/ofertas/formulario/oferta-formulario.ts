import { CurrencyPipe } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { ahora, haceDias } from '../../../shared/fecha';
import { Icono } from '../../../shared/icono/icono';
import { revisarImagen } from '../../../shared/imagen';
import { normalizar } from '../../../shared/lista/normalizar';
import { numero } from '../../../shared/numero';
import { Oferta, conDescuento, estadoDe } from '../../../shared/ofertas/oferta';
import { OfertasService } from '../../../shared/ofertas/ofertas.service';
import { masBarata } from '../../../shared/productos/producto';
import { ProductosService } from '../../../shared/productos/productos.service';

/** Lo que debe medir la imagen del banner, en píxeles */
const BANNER = { ancho: 1200, alto: 500 };

/** Crear una oferta (/ofertas/nueva) o editar una (/ofertas/{id}) */
@Component({
  selector: 'app-oferta-formulario',
  imports: [CurrencyPipe, Icono, ReactiveFormsModule, RouterLink],
  templateUrl: './oferta-formulario.html',
  styleUrls: [
    '../../../shared/pagina.css',
    '../../../shared/lista/lista.css',
    '../../../shared/formulario.css',
    '../../../shared/rango.css',
    './oferta-formulario.css',
  ],
})
export class OfertaFormulario {
  private readonly servicio = inject(OfertasService);
  protected readonly catalogo = inject(ProductosService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly injector = inject(Injector);
  private readonly elemento: HTMLElement = inject(ElementRef).nativeElement;
  private readonly ruta = inject(ActivatedRoute).snapshot;

  // null al crear una nueva
  protected readonly id = this.ruta.paramMap.get('id');
  // undefined al crear, o si alguien escribe en la dirección una que no existe
  protected readonly oferta = this.servicio.ofertas().find(({ id }) => id === this.id);
  // Se decide una sola vez: con un doble clic en «Publicar» no se agrega dos veces
  private readonly idAlGuardar = this.id ?? crypto.randomUUID();

  protected readonly form = this.fb.group({
    nombre: this.oferta?.nombre ?? '',
    tipo: this.fb.control<Oferta['tipo']>(this.oferta?.tipo ?? 'PORCENTAJE'),
    // Texto, para aceptar «12,5» y «12.5»
    valor: String(this.oferta?.valor ?? ''),
    // Una nueva empieza mañana y dura 7 días
    desde: this.oferta?.desde ?? `${haceDias(-1)}T00:00`,
    hasta: this.oferta?.hasta ?? `${haceDias(-7)}T23:59`,
    enInicio: this.oferta?.enInicio ?? true,
  });

  // Los errores salen al intentar guardar, no mientras se llena por primera vez
  protected readonly intentado = signal(false);

  /** Lo pregunta la ruta antes de salir de esta página */
  puedeSalir(): boolean {
    // Sin sesión hay que dejar ir al login sin preguntar nada
    if (!this.form.dirty || !this.auth.autenticado()) return true;
    return confirm('¿Salir sin guardar? Se perderán los cambios de esta oferta.');
  }

  protected elegirTipo(tipo: Oferta['tipo']): void {
    this.form.controls.tipo.setValue(tipo);
    this.form.markAsDirty();
  }

  // ---------- Productos ----------

  protected readonly texto = signal('');
  protected readonly categoria = signal('');

  // «Crear oferta», en Lotes, llega con el producto en la dirección: ?producto=…
  protected readonly elegidos = signal<ReadonlySet<string>>(
    new Set(
      this.oferta?.productoIds ??
        this.catalogo
          .productos()
          .filter(({ id }) => id === this.ruta.queryParamMap.get('producto'))
          .map(({ id }) => id),
    ),
  );

  // La oferta es del producto completo: se muestra su presentación más barata
  private readonly disponibles = computed(() =>
    this.catalogo
      .productos()
      // Uno inactivo solo sale si la oferta ya lo tenía, para poder quitarlo
      .filter(({ id, activo }) => activo || this.oferta?.productoIds.includes(id))
      .map((producto) => ({ producto, presentacion: masBarata(producto) })),
  );
  protected readonly incluidos = computed(() =>
    this.disponibles().filter(({ producto }) => this.elegidos().has(producto.id)),
  );
  protected readonly visibles = computed(() => {
    const buscado = normalizar(this.texto());
    return this.disponibles().filter(
      ({ producto }) =>
        normalizar(producto.nombre).includes(buscado) &&
        (!this.categoria() ||
          this.catalogo.principales().get(producto.categoriaId)?.id === this.categoria()),
    );
  });

  protected marcar(id: string, elegido: boolean): void {
    this.elegidos.update((ids) => {
      const nuevos = new Set(ids);
      if (elegido) nuevos.add(id);
      else nuevos.delete(id);
      return nuevos;
    });
    this.form.markAsDirty();
  }

  /** El precio con la oferta; NaN mientras el valor no sirva */
  protected rebajado(precio: number): number {
    const { tipo, valor } = this.form.getRawValue();
    return conDescuento(precio, { tipo, valor: numero(valor) });
  }

  /** Otras ofertas sin terminar que ya tienen alguno de estos productos */
  protected coincidencias() {
    const { desde, hasta } = this.form.getRawValue();
    return this.servicio
      .ofertas()
      .filter((otra) => otra.id !== this.id && ['ACTIVA', 'PROGRAMADA'].includes(estadoDe(otra)))
      .map((otra) => {
        const nombres = this.incluidos()
          .filter(({ producto }) => otra.productoIds.includes(producto.id))
          .map(({ producto }) => producto.nombre);
        return {
          otra,
          cuantos: nombres.length,
          // Con muchos, la lista de nombres no se lee
          nombres:
            nombres.length > 3
              ? `${nombres.length} de estos productos`
              : new Intl.ListFormat('es').format(nombres),
          hasta: diaYMes(otra.hasta),
          seCruzan: otra.desde <= hasta && otra.hasta >= desde,
        };
      })
      .filter(({ cuantos }) => cuantos);
  }

  // ---------- Banner ----------

  protected readonly banner = signal(this.oferta?.banner ?? null);
  protected readonly errorBanner = signal('');

  /** Al elegir una imagen, o al arrastrarla encima del campo */
  protected async subir(campo: HTMLInputElement): Promise<void> {
    const archivo = campo.files?.[0];
    if (!archivo) return;
    const error = await revisarImagen(archivo, BANNER.ancho, BANNER.alto);
    this.errorBanner.set(error && `${archivo.name}: ${error}`);
    if (!error) {
      // BACKEND: solo se ve en este navegador. Al guardar hay que enviar el archivo
      this.banner.set(URL.createObjectURL(archivo));
      this.form.markAsDirty();
    }
    // Sin esto, elegir otra vez el mismo archivo no haría nada
    campo.value = '';
  }

  protected quitarBanner(): void {
    this.banner.set(null);
    this.form.markAsDirty();
  }

  // ---------- Vista previa ----------

  /** «Del 20 al 26 oct», o vacío si falta una fecha */
  protected periodo(): string {
    const { desde, hasta } = this.form.getRawValue();
    if (!desde || !hasta) return '';
    const mismoMes = desde.slice(0, 7) === hasta.slice(0, 7);
    return `Del ${mismoMes ? Number(desde.slice(8, 10)) : corta(desde)} al ${corta(hasta)}`;
  }

  // ---------- Revisar y guardar ----------

  protected problemaValor(): string {
    const { tipo, valor } = this.form.getRawValue();
    if (!(numero(valor) > 0)) {
      return `Escribe cuánto se descuenta, como ${tipo === 'PORCENTAJE' ? '15' : '0.50'}.`;
    }
    if (tipo === 'PORCENTAJE' && numero(valor) >= 100) return 'Debe ser menos de 100 %.';
    const gratis = this.incluidos().find(({ presentacion }) => !this.rebajado(presentacion.precio));
    return gratis ? `Con ese descuento, «${gratis.producto.nombre}» quedaría en $0.00.` : '';
  }

  protected problemaFechas(): string {
    const { desde, hasta } = this.form.getRawValue();
    if (!desde || !hasta) return 'Elige cuándo empieza y cuándo termina.';
    if (hasta <= desde) return 'Debe terminar después de empezar.';
    return hasta < ahora() ? 'La fecha en que termina ya pasó.' : '';
  }

  protected guardar(): void {
    const datos = this.form.getRawValue();
    const nombre = datos.nombre.trim();

    if (!nombre || this.problemaValor() || this.problemaFechas() || !this.incluidos().length) {
      this.intentado.set(true);
      // Lleva al primer campo con error, cuando ya esté marcado en pantalla
      afterNextRender(
        () => this.elemento.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
        { injector: this.injector },
      );
      return;
    }

    const oferta: Oferta = {
      id: this.idAlGuardar,
      nombre,
      tipo: datos.tipo,
      valor: numero(datos.valor),
      desde: datos.desde,
      hasta: datos.hasta,
      encendida: this.oferta?.encendida ?? true,
      productoIds: this.incluidos().map(({ producto }) => producto.id),
      banner: this.banner(),
      enInicio: datos.enInicio,
      color: this.oferta?.color ?? 'azul',
      icono: this.oferta?.icono ?? 'ofertas',
    };
    // BACKEND: esperar la respuesta antes de volver a la lista; si falla, quedarse aquí
    this.servicio.guardar(oferta);
    this.form.markAsPristine();
    const resultado = {
      ACTIVA: 'ya está activa',
      PROGRAMADA: `quedó programada para el ${diaYMes(oferta.desde)}`,
      APAGADA: 'se guardó, pero está apagada',
      FINALIZADA: 'se guardó',
    }[estadoDe(oferta)];
    void this.router.navigateByUrl('/ofertas', { info: `«${nombre}» ${resultado}.` });
  }
}

/** «2026-10-19T23:59» → «19/10», con el año si no es este */
function diaYMes(fecha: string): string {
  const partes = fecha.slice(0, 10).split('-').reverse();
  return partes.slice(0, partes[2] === haceDias(0).slice(0, 4) ? 2 : 3).join('/');
}

/** «2026-10-26T23:59» → «26 oct» */
function corta(fecha: string): string {
  return new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' }).format(new Date(fecha));
}
