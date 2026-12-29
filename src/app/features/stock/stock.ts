import { CurrencyPipe } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { cuando } from '../../shared/fecha';
import { Icono } from '../../shared/icono/icono';
import { normalizar } from '../../shared/lista/normalizar';
import { POR_PAGINA, Paginador } from '../../shared/lista/paginador';
import {
  Presentacion,
  Producto,
  cantidad,
  leerCantidad,
  stockBajo,
} from '../../shared/productos/producto';
import { ProductosService } from '../../shared/productos/productos.service';

type Estado = 'SIN' | 'BAJO' | 'NORMAL';

/** Cuánto hay de cada presentación, y la ventana para corregirlo después de contar */
@Component({
  selector: 'app-stock',
  imports: [CurrencyPipe, Icono, Paginador, ReactiveFormsModule, RouterLink],
  templateUrl: './stock.html',
  styleUrls: [
    '../../shared/pagina.css',
    '../../shared/resumen.css',
    '../../shared/lista/lista.css',
    '../../shared/formulario.css',
    './stock.css',
  ],
})
export class Stock {
  protected readonly servicio = inject(ProductosService);
  private readonly injector = inject(Injector);

  private readonly filas = computed(() =>
    this.servicio.existencias().map(({ producto, presentacion }) => ({
      producto,
      presentacion,
      estado: estadoDe(presentacion),
    })),
  );

  // BACKEND: los suma entre los productos cargados. Con un catálogo grande deben llegar calculados
  protected readonly resumen = computed(() => {
    const filas = this.filas();
    const contar = (estado: Estado) => filas.filter((fila) => fila.estado === estado).length;
    return {
      activas: filas.length,
      bajo: contar('BAJO'),
      sinStock: contar('SIN'),
      valor: filas.reduce(
        (total, { presentacion }) => total + presentacion.stock * (presentacion.costo ?? 0),
        0,
      ),
      // Sin decirlo, el valor parecería completo
      sinCosto: filas.filter(({ presentacion }) => presentacion.costo === null).length,
    };
  });

  // Los filtros; vacío significa «todos»
  protected readonly texto = signal('');
  protected readonly categoria = signal('');
  protected readonly estado = signal('');

  // BACKEND: filtra, ordena y pagina en el navegador, igual que la lista de Productos
  protected readonly filtrados = computed(() => {
    const [categoria, estado] = [this.categoria(), this.estado()];
    const buscado = normalizar(this.texto());
    return (
      this.filas()
        .filter(
          ({ producto, presentacion, ...fila }) =>
            (!categoria ||
              this.servicio.principales().get(producto.categoriaId)?.id === categoria) &&
            (!estado || fila.estado === estado) &&
            [producto.nombre, presentacion.sku].some((texto) =>
              normalizar(texto).includes(buscado),
            ),
        )
        // Primero lo que hay que reponer
        .sort((a, b) => Number(a.estado === 'NORMAL') - Number(b.estado === 'NORMAL'))
    );
  });

  private readonly totalPaginas = computed(() => Math.ceil(this.filtrados().length / POR_PAGINA));
  // Vuelve a la 1 si cambia un filtro o la cantidad de páginas, pero no al ajustar
  protected readonly pagina = linkedSignal({
    source: () => [this.texto(), this.categoria(), this.estado(), this.totalPaginas()],
    computation: () => 1,
  });
  protected readonly visibles = computed(() =>
    this.filtrados().slice((this.pagina() - 1) * POR_PAGINA, this.pagina() * POR_PAGINA),
  );

  protected readonly cantidad = cantidad;
  protected readonly cuando = cuando;

  // ---------- Ventana para ajustar ----------

  private readonly ventana = viewChild.required<ElementRef<HTMLDialogElement>>('ventana');
  protected readonly ajuste = signal<{ producto: Producto; presentacion: Presentacion } | null>(
    null,
  );
  protected readonly intentado = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({ contado: '', motivo: '' });
  // Lo último que se ajustó, para decirlo arriba
  protected readonly aviso = signal('');

  protected abrir(producto: Producto, presentacion: Presentacion): void {
    this.form.reset();
    this.intentado.set(false);
    this.aviso.set('');
    this.ajuste.set({ producto, presentacion });
    // Cuando ya tiene el contenido: así el cursor entra directo en la cantidad
    afterNextRender(() => this.ventana().nativeElement.showModal(), { injector: this.injector });
  }

  protected cerrar(): void {
    this.ventana().nativeElement.close();
  }

  private contado({ unidad }: Presentacion): number {
    return leerCantidad(this.form.getRawValue().contado, unidad);
  }

  /** «+16» o «-2,5 lb»; vacío mientras no se escriba una cantidad que sirva */
  protected diferencia(presentacion: Presentacion): string {
    const diferencia = this.contado(presentacion) - presentacion.stock;
    if (Number.isNaN(diferencia)) return '';
    return (diferencia > 0 ? '+' : '') + cantidad(diferencia, presentacion.unidad);
  }

  protected problemaContado(presentacion: Presentacion): string {
    const contado = this.contado(presentacion);
    if (Number.isNaN(contado)) {
      return presentacion.unidad.decimales
        ? 'Escribe cuánto hay, como 18,5.'
        : 'Escribe cuántas hay, sin decimales.';
    }
    return contado === presentacion.stock ? 'Es lo mismo que ya dice el sistema.' : '';
  }

  protected guardar(producto: Producto, presentacion: Presentacion): void {
    const motivo = this.form.getRawValue().motivo.trim();
    if (this.problemaContado(presentacion) || !motivo) {
      this.intentado.set(true);
      // Lleva al primer campo con error, cuando ya esté marcado en pantalla
      afterNextRender(
        () =>
          this.ventana().nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
        { injector: this.injector },
      );
      return;
    }
    const contado = this.contado(presentacion);
    this.servicio.ajustarStock(presentacion, contado, motivo);
    const { stock, unidad } = presentacion;
    this.aviso.set(
      `«${producto.nombre}, ${presentacion.descripcion}» pasó de ${cantidad(stock, unidad)} ` +
        `a ${cantidad(contado, unidad)}. Motivo: ${motivo}`,
    );
    this.cerrar();
    // El navegador devuelve el cursor al botón, pero se pierde si la fila cambia de lugar
    const boton = document.activeElement as HTMLElement;
    afterNextRender(() => boton.focus(), { injector: this.injector });
  }
}

function estadoDe(presentacion: Presentacion): Estado {
  if (!presentacion.stock) return 'SIN';
  return stockBajo(presentacion) ? 'BAJO' : 'NORMAL';
}
