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
import { Router, RouterLink } from '@angular/router';
import { cuando, dia, haceDias } from '../../../shared/fecha';
import { Icono } from '../../../shared/icono/icono';
import { normalizar } from '../../../shared/lista/normalizar';
import { POR_PAGINA, Paginador } from '../../../shared/lista/paginador';
import { Movimiento, TIPOS, codigo } from '../../../shared/productos/movimiento';
import { cantidad } from '../../../shared/productos/producto';
import { ProductosService } from '../../../shared/productos/productos.service';

/** Todo lo que entró y salió del inventario, con quién lo hizo. El ojito muestra los productos */
@Component({
  selector: 'app-movimientos',
  imports: [CurrencyPipe, Icono, Paginador, RouterLink],
  templateUrl: './movimientos.html',
  styleUrls: [
    '../../../shared/pagina.css',
    '../../../shared/lista/lista.css',
    '../../../shared/formulario.css',
    './movimientos.css',
  ],
})
export class Movimientos {
  protected readonly servicio = inject(ProductosService);
  private readonly injector = inject(Injector);

  // Lo manda «Ingreso de mercadería» al guardar. Con info no vuelve a salir al recargar la página
  protected readonly aviso = inject(Router).currentNavigation()?.extras.info;

  // ---------- Filtros; vacío significa «todos» ----------

  protected readonly texto = signal('');
  /** Cuántos días mostrar, contando hoy; 0 son todos */
  protected readonly periodo = signal(7);
  protected readonly tipo = signal('');
  protected readonly naturaleza = signal('');
  protected readonly responsable = signal('');

  protected readonly tipos = Object.entries(TIPOS);
  protected readonly responsables = computed(() =>
    [...new Set(this.servicio.movimientos().map(({ responsable }) => responsable))].sort(),
  );

  // BACKEND: filtra y pagina en el navegador. Los movimientos crecen cada día: los filtros y la
  // página deben ir en la petición
  protected readonly filtrados = computed(() => {
    const desde = this.periodo() ? haceDias(this.periodo() - 1) : '';
    const [tipo, naturaleza, responsable] = [this.tipo(), this.naturaleza(), this.responsable()];
    const buscado = normalizar(this.texto());
    return this.servicio
      .movimientos()
      .filter(
        (movimiento) =>
          dia(new Date(movimiento.fecha)) >= desde &&
          (!tipo || movimiento.tipo === tipo) &&
          (!naturaleza || TIPOS[movimiento.tipo].naturaleza === naturaleza) &&
          (!responsable || movimiento.responsable === responsable) &&
          [
            codigo(movimiento.numero),
            movimiento.documento,
            ...movimiento.detalle.map(({ presentacionId }) => this.nombre(presentacionId)),
          ].some((texto) => normalizar(texto).includes(buscado)),
      );
  });

  private readonly totalPaginas = computed(() => Math.ceil(this.filtrados().length / POR_PAGINA));
  protected readonly pagina = linkedSignal({
    source: () => [
      this.texto(),
      this.periodo(),
      this.tipo(),
      this.naturaleza(),
      this.responsable(),
      this.totalPaginas(),
    ],
    computation: () => 1,
  });
  protected readonly visibles = computed(() =>
    this.filtrados().slice((this.pagina() - 1) * POR_PAGINA, this.pagina() * POR_PAGINA),
  );

  protected readonly TIPOS = TIPOS;
  protected readonly codigo = codigo;
  protected readonly cuando = cuando;
  protected readonly cantidad = cantidad;

  // El movimiento queda aunque después se quite esa presentación del producto
  protected nombre(presentacionId: string): string {
    const suya = this.servicio.presentaciones().get(presentacionId);
    return suya
      ? `${suya.producto.nombre}, ${suya.presentacion.descripcion}`
      : 'Presentación eliminada';
  }

  // ---------- Ventana con los productos ----------

  private readonly ventana = viewChild.required<ElementRef<HTMLDialogElement>>('ventana');
  protected readonly abierto = signal<Movimiento | null>(null);

  protected abrir(movimiento: Movimiento): void {
    this.abierto.set(movimiento);
    afterNextRender(() => this.ventana().nativeElement.showModal(), { injector: this.injector });
  }

  protected cerrar(): void {
    this.ventana().nativeElement.close();
  }
}
