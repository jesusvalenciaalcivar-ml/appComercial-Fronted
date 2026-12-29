import { DatePipe } from '@angular/common';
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
import { RouterLink } from '@angular/router';
import { Icono } from '../../shared/icono/icono';
import { normalizar } from '../../shared/lista/normalizar';
import { POR_PAGINA, Paginador } from '../../shared/lista/paginador';
import { decimal } from '../../shared/numero';
import { Lote, Presentacion, Producto, cantidad } from '../../shared/productos/producto';
import { ProductosService } from '../../shared/productos/productos.service';

interface Fila {
  lote: Lote;
  producto: Producto;
  presentacion: Presentacion;
  /** Cuántos faltan para que venza; negativo si ya venció */
  dias: number;
}

/** Los lotes que quedan, del que vence primero al último, y la baja de los vencidos */
@Component({
  selector: 'app-lotes',
  imports: [DatePipe, Icono, Paginador, RouterLink],
  templateUrl: './lotes.html',
  styleUrls: [
    '../../shared/pagina.css',
    '../../shared/resumen.css',
    '../../shared/lista/lista.css',
    '../../shared/formulario.css',
    './lotes.css',
  ],
})
export class Lotes {
  protected readonly servicio = inject(ProductosService);
  private readonly injector = inject(Injector);

  private readonly filas = computed(() => {
    const presentaciones = this.servicio.presentaciones();
    return this.servicio
      .lotes()
      .flatMap((lote): Fila[] => {
        const suya = presentaciones.get(lote.presentacionId);
        return suya ? [{ lote, ...suya, dias: diasPara(lote.caducidad) }] : [];
      })
      .sort((a, b) => a.dias - b.dias);
  });
  protected readonly vencidos = computed(() => this.filas().filter(({ dias }) => dias < 0));

  // Cada lote cuenta en una sola tarjeta: el que vence mañana no se repite en «7 días»
  protected readonly tarjetas = computed(() => {
    const entre = (desde: number, hasta: number) =>
      this.filas().filter(({ dias }) => dias >= desde && dias <= hasta).length;
    return [
      { titulo: 'Vencidos', total: this.vencidos().length, color: 'rojo' },
      { titulo: 'Vencen en 1 día', total: entre(0, 1), color: 'rojo' },
      { titulo: 'Vencen en 7 días', total: entre(2, 7), color: 'ambar' },
      { titulo: 'Vencen en 30 días', total: entre(8, 30), color: 'amarillo' },
    ];
  });

  // ---------- Filtros ----------

  protected readonly texto = signal('');
  // Hasta cuántos días faltan. Los vencidos salen siempre: son los más urgentes
  protected readonly limite = signal(30);
  protected readonly categoria = signal('');

  // BACKEND: filtra y pagina en el navegador, igual que las listas de Productos y Stock
  protected readonly filtrados = computed(() => {
    const [limite, categoria] = [this.limite(), this.categoria()];
    const buscado = normalizar(this.texto());
    return this.filas().filter(
      ({ lote, producto, dias }) =>
        dias <= limite &&
        (!categoria || this.servicio.principales().get(producto.categoriaId)?.id === categoria) &&
        [producto.nombre, lote.codigo].some((texto) => normalizar(texto).includes(buscado)),
    );
  });

  private readonly totalPaginas = computed(() => Math.ceil(this.filtrados().length / POR_PAGINA));
  protected readonly pagina = linkedSignal({
    source: () => [this.texto(), this.limite(), this.categoria(), this.totalPaginas()],
    computation: () => 1,
  });
  protected readonly visibles = computed(() =>
    this.filtrados().slice((this.pagina() - 1) * POR_PAGINA, this.pagina() * POR_PAGINA),
  );

  protected readonly cantidad = cantidad;
  protected readonly decimal = decimal;
  protected readonly vence = vence;
  protected readonly vencio = vencio;
  protected readonly color = color;

  // ---------- Ventana para dar de baja ----------

  private readonly ventana = viewChild.required<ElementRef<HTMLDialogElement>>('ventana');
  private readonly hecho = viewChild<ElementRef<HTMLElement>>('hecho');
  protected readonly baja = signal<Fila | null>(null);
  // Lo último que se dio de baja, para decirlo arriba
  protected readonly aviso = signal('');

  protected abrir(fila: Fila): void {
    this.aviso.set('');
    this.baja.set(fila);
    afterNextRender(() => this.ventana().nativeElement.showModal(), { injector: this.injector });
  }

  protected cerrar(): void {
    this.ventana().nativeElement.close();
  }

  // BACKEND: cerrar la ventana solo cuando la ruta responda, y apagar el botón mientras tanto
  protected darDeBaja({ lote, producto, presentacion }: Fila): void {
    this.servicio.darDeBaja(lote);
    this.aviso.set(
      `El lote ${lote.codigo} de ${producto.nombre} se dio de baja: ` +
        `${decimal(lote.cantidad)} ${presentacion.unidad.corta} menos en el stock.`,
    );
    this.cerrar();
    // Su fila ya no existe: sin esto, quien usa el teclado volvería al principio de la página
    afterNextRender(() => this.hecho()?.nativeElement.focus(), { injector: this.injector });
  }
}

// Cuenta días del calendario y no horas. round: un día con cambio de horario no tiene 24
// shortcut: usa la fecha de este computador; la que manda al dar de baja debe ser la del backend
function diasPara(caducidad: string): number {
  const hoy = new Date().setHours(0, 0, 0, 0);
  return Math.round((new Date(`${caducidad}T00:00`).getTime() - hoy) / 86_400_000);
}

function vence(dias: number): string {
  if (dias < 0) return 'Vencido';
  if (dias === 0) return 'Hoy';
  return dias === 1 ? 'Mañana' : `${dias} días`;
}

function vencio(dias: number): string {
  return dias === -1 ? 'venció ayer' : `venció hace ${-dias} días`;
}

function color(dias: number): string {
  if (dias <= 1) return 'rojo';
  if (dias <= 7) return 'ambar';
  return dias <= 14 ? 'amarillo' : 'verde';
}
