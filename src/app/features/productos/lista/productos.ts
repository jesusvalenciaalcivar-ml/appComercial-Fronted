import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Icono } from '../../../shared/icono/icono';
import { Casillas } from '../../../shared/lista/casillas';
import { normalizar } from '../../../shared/lista/normalizar';
import { POR_PAGINA, Paginador } from '../../../shared/lista/paginador';
import { decimal } from '../../../shared/numero';
import { OfertasService } from '../../../shared/ofertas/ofertas.service';
import { masBarata, principal, stockBajo } from '../../../shared/productos/producto';
import { ProductosService } from '../../../shared/productos/productos.service';

/** La tabla de productos, con buscador, filtros, páginas y el interruptor para activarlos */
@Component({
  selector: 'app-productos',
  imports: [CurrencyPipe, Icono, Paginador, RouterLink, RouterOutlet],
  templateUrl: './productos.html',
  styleUrls: ['../../../shared/pagina.css', '../../../shared/lista/lista.css', './productos.css'],
})
export class Productos {
  protected readonly servicio = inject(ProductosService);
  protected readonly enOferta = inject(OfertasService).enOferta;

  // El formulario se abre encima y la lista solo se esconde: al volver siguen la página y los filtros
  protected readonly formularioAbierto = signal(false);

  protected readonly presentaciones = computed(() =>
    this.servicio
      .productos()
      .reduce((total, { presentaciones }) => total + presentaciones.length, 0),
  );

  // Los filtros; vacío significa «todos»
  protected readonly texto = signal('');
  protected readonly categoria = signal('');
  protected readonly marca = signal('');
  protected readonly estado = signal('activos');
  protected readonly soloStockBajo = signal(false);

  // BACKEND: filtra y pagina en el navegador, sobre todo el catálogo cargado. Con miles de productos,
  // los filtros y la página deben ir en la petición y filtrar el backend
  protected readonly filtrados = computed(() => {
    const [categoria, marca, estado] = [this.categoria(), this.marca(), this.estado()];
    const buscado = normalizar(this.texto());
    const marcas = new Map(this.servicio.marcas().map((una) => [una.id, una.nombre]));
    return this.servicio
      .productos()
      .map((producto) => {
        const presentacion = principal(producto);
        return {
          producto,
          presentacion,
          // La principal: así su filtro incluye a las que tiene dentro
          categoria: this.servicio.principales().get(producto.categoriaId),
          marca: marcas.get(producto.marcaId ?? ''),
          precio: masBarata(producto).precio,
          stockBajo: stockBajo(presentacion),
        };
      })
      .filter(
        ({ producto, ...fila }) =>
          (!categoria || fila.categoria?.id === categoria) &&
          (!marca || producto.marcaId === marca) &&
          (!estado || producto.activo === (estado === 'activos')) &&
          (!this.soloStockBajo() || fila.stockBajo) &&
          [producto.nombre, ...producto.presentaciones.map(({ sku }) => sku)].some((texto) =>
            normalizar(texto).includes(buscado),
          ),
      );
  });

  private readonly totalPaginas = computed(() => Math.ceil(this.filtrados().length / POR_PAGINA));
  // Vuelve a la 1 si cambia un filtro o la cantidad de páginas, pero no al editar un producto
  protected readonly pagina = linkedSignal({
    source: () => [
      this.texto(),
      this.categoria(),
      this.marca(),
      this.estado(),
      this.soloStockBajo(),
      this.totalPaginas(),
    ],
    computation: () => 1,
  });
  protected readonly visibles = computed(() =>
    this.filtrados().slice((this.pagina() - 1) * POR_PAGINA, this.pagina() * POR_PAGINA),
  );

  // Todavía no hay ninguna acción para los productos marcados
  protected readonly casillas = new Casillas(
    computed(() => this.visibles().map(({ producto }) => producto.id)),
  );

  protected readonly decimal = decimal;
}
