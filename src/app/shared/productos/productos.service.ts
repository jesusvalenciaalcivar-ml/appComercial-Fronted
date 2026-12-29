import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthService, nombreCorto } from '../../core/auth/auth.service';
import { CATEGORIAS, LOTES, MARCAS, MOVIMIENTOS, PRODUCTOS, UNIDADES } from './datos-ejemplo';
import { Ingreso, Movimiento, TIPOS } from './movimiento';
import {
  Categoria,
  Lote,
  Marca,
  Presentacion,
  Producto,
  Unidad,
  esElLote,
  stockBajo,
} from './producto';

/**
 * El catálogo y su inventario: los productos con su stock, sus lotes y sus movimientos, las categorías
 * y las marcas. Lo usan las secciones de Catálogo y de Inventario; el menú y el Dashboard cuentan lo
 * que falta reponer.
 *
 * BACKEND: es el archivo principal para conectar. Hoy los productos son de ejemplo y los cambios
 * viven en memoria: se pierden al recargar. Las rutas son propuestas, están explicadas en el README,
 * en «Conectar el catálogo con el backend».
 */
@Injectable({ providedIn: 'root' })
export class ProductosService {
  private readonly auth = inject(AuthService);
  // BACKEND: empieza vacía y se llena con GET /api/v1/panel/productos
  private readonly lista = signal(PRODUCTOS);

  /** Solo lectura: las pantallas usan los métodos de abajo para cambiarla */
  readonly productos = this.lista.asReadonly();
  // BACKEND: GET /api/v1/panel/categorias, /marcas y /unidades
  private readonly listaCategorias = signal(CATEGORIAS);
  private readonly listaMarcas = signal(MARCAS);
  readonly categorias = this.listaCategorias.asReadonly();
  readonly marcas = this.listaMarcas.asReadonly();
  private readonly listaUnidades = signal(UNIDADES);
  readonly unidades = this.listaUnidades.asReadonly();
  // BACKEND: GET /api/v1/panel/lotes, solo los que tienen fecha de caducidad y algo todavía
  private readonly listaLotes = signal(LOTES);
  readonly lotes = this.listaLotes.asReadonly();
  // BACKEND: GET /api/v1/panel/movimientos. Del más nuevo al más viejo
  private readonly listaMovimientos = signal(MOVIMIENTOS);
  readonly movimientos = this.listaMovimientos.asReadonly();

  /** Las categorías principales, cada una con las que tiene dentro */
  // shortcut: solo dos niveles, como en el diseño; la base de datos permite más
  readonly arbol = computed(() =>
    this.categorias()
      .filter(({ padreId }) => !padreId)
      .map((categoria) => ({
        categoria,
        hijas: this.categorias().filter(({ padreId }) => padreId === categoria.id),
      })),
  );

  /** La principal de cada categoría, por id: la de «Quesos» es «Lácteos y quesos» */
  readonly principales = computed(
    () =>
      new Map(
        this.arbol().flatMap(({ categoria, hijas }) =>
          [categoria, ...hijas].map(({ id }) => [id, categoria] as const),
        ),
      ),
  );

  /** Todas las presentaciones por id, cada una con su producto */
  readonly presentaciones = computed(
    () =>
      new Map(
        this.productos().flatMap((producto) =>
          producto.presentaciones.map(
            (presentacion) => [presentacion.id, { producto, presentacion }] as const,
          ),
        ),
      ),
  );

  /** Lo que está a la venta, con su producto: una por cada fila de Stock */
  readonly existencias = computed(() =>
    this.productos()
      .filter(({ activo }) => activo)
      .flatMap((producto) =>
        producto.presentaciones
          .filter(({ activa }) => activa)
          .map((presentacion) => ({ producto, presentacion })),
      ),
  );
  /** Las que están en el mínimo o por debajo, también las que se acabaron */
  readonly porReponer = computed(() =>
    this.existencias().filter(({ presentacion }) => stockBajo(presentacion)),
  );

  /** Lo último que se hizo, para decirlo arriba de la lista. desactivado permite deshacerlo */
  readonly aviso = signal<{ texto: string; desactivado?: Producto } | null>(null);

  /**
   * Cambia el producto que tiene ese id o, si no existe, lo agrega al principio.
   *
   * BACKEND: PUT /productos/{id} si ya existía y POST /productos si es nuevo. Los id nuevos, del
   * producto y de sus presentaciones, los pone el backend.
   */
  guardar(producto: Producto): void {
    this.lista.update((lista) =>
      lista.some(({ id }) => id === producto.id)
        ? lista.map((otro) => (otro.id === producto.id ? producto : otro))
        : [producto, ...lista],
    );
    this.aviso.set({ texto: `«${producto.nombre}» se guardó.` });
  }

  /** BACKEND: PATCH /productos/{id}/activo */
  activar(producto: Producto, activo: boolean): void {
    this.guardar({ ...producto, activo });
    this.aviso.set(
      activo
        ? { texto: `«${producto.nombre}» quedó activo.` }
        : { texto: `«${producto.nombre}» quedó inactivo.`, desactivado: producto },
    );
  }

  /** BACKEND: POST /unidades */
  agregarUnidad(unidad: Unidad): void {
    this.listaUnidades.update((lista) => [...lista, unidad]);
  }

  // ---------- Inventario ----------

  /**
   * Deja el stock de una presentación en lo que se contó de verdad.
   *
   * BACKEND: POST /stock/ajustes. Envía también el stock que se veía en pantalla: si mientras tanto
   * hubo una venta, el backend responde 409.
   */
  ajustarStock({ id, stock }: Presentacion, contado: number, motivo: string): void {
    this.registrar({
      tipo: contado > stock ? 'AJUSTE_ENTRADA' : 'AJUSTE_SALIDA',
      documento: motivo,
      detalle: [
        {
          presentacionId: id,
          cantidad: sinSobras(Math.abs(contado - stock)),
          lote: null,
          costo: null,
        },
      ],
    });
  }

  /**
   * Retira un lote completo: ya no se vende y su cantidad se resta del stock.
   *
   * BACKEND: POST /lotes/{id}/baja. Guarda el movimiento como MERMA, «Merma o caducidad».
   */
  darDeBaja({ id, codigo, presentacionId, cantidad }: Lote): void {
    this.listaLotes.update((lista) => lista.filter((lote) => lote.id !== id));
    this.registrar({
      tipo: 'MERMA',
      documento: `Lote ${codigo}`,
      detalle: [{ presentacionId, cantidad, lote: codigo, costo: null }],
    });
  }

  /**
   * Suma lo que llegó al stock y a sus lotes, y deja el costo de esta compra. Devuelve el movimiento.
   *
   * BACKEND: POST /movimientos/ingresos, todo en una sola transacción.
   */
  ingresar({ tipo, documento, fecha, sucursal, observacion, detalle }: Ingreso): Movimiento {
    this.listaLotes.update((lista) =>
      detalle.reduce((lotes, { presentacionId, lote: codigo, cantidad, caducidad }) => {
        if (!codigo) return lotes;
        const actual = lotes.find((lote) => esElLote(lote, presentacionId, codigo));
        return actual
          ? lotes.map((lote) =>
              lote === actual ? { ...lote, cantidad: sinSobras(lote.cantidad + cantidad) } : lote,
            )
          : [
              ...lotes,
              { id: crypto.randomUUID(), codigo, presentacionId, sucursal, cantidad, caducidad },
            ];
      }, lista),
    );
    return this.registrar({
      tipo,
      documento,
      observacion,
      // El día elegido, con la hora en que se registra
      fecha: new Date(`${fecha}T${new Date().toTimeString().slice(0, 8)}`).toISOString(),
      detalle: detalle.map(({ presentacionId, cantidad, lote, costo }) => ({
        presentacionId,
        cantidad,
        lote,
        costo,
      })),
    });
  }

  /** El único lugar que cambia el stock: así ningún cambio queda sin su movimiento */
  private registrar(
    nuevo: Pick<Movimiento, 'tipo' | 'documento' | 'detalle'> &
      Partial<Pick<Movimiento, 'fecha' | 'observacion'>>,
  ): Movimiento {
    const ahora = new Date().toISOString();
    const usuario = this.auth.usuario();
    const movimiento: Movimiento = {
      fecha: ahora,
      observacion: '',
      ...nuevo,
      // BACKEND: el número y el responsable los pone el backend; nunca llegan en la petición
      numero: (this.movimientos()[0]?.numero ?? 0) + 1,
      responsable: usuario ? nombreCorto(usuario) : '—',
    };
    this.listaMovimientos.update((lista) => [movimiento, ...lista]);

    const signo = TIPOS[nuevo.tipo].naturaleza === 'E' ? 1 : -1;
    this.lista.update((lista) =>
      lista.map((producto) => ({
        ...producto,
        presentaciones: producto.presentaciones.map((presentacion) => {
          const suyas = nuevo.detalle.filter((linea) => linea.presentacionId === presentacion.id);
          if (!suyas.length) return presentacion;
          const cambio = suyas.reduce((total, { cantidad }) => total + cantidad, 0) * signo;
          return {
            ...presentacion,
            // Nunca menos de 0: un ajuste pudo dejar menos de lo que dicen los lotes
            stock: Math.max(0, sinSobras(presentacion.stock + cambio)),
            costo: suyas.at(-1)?.costo ?? presentacion.costo,
            ultimoMovimiento: ahora,
          };
        }),
      })),
    );
    return movimiento;
  }

  // ---------- Categorías y marcas ----------

  /**
   * Cambia la categoría que tiene ese id o la agrega. posicion es su lugar entre las que están
   * dentro de la misma, desde 0; sin ella se queda donde está, o va al final si llega de otro lado.
   *
   * BACKEND: PUT /categorias/{id} o POST /categorias. Guarda la posición en la columna orden.
   */
  guardarCategoria(categoria: Categoria, posicion?: number): void {
    this.listaCategorias.update((lista) => {
      const hermanas = lista.filter(({ padreId }) => padreId === categoria.padreId);
      const actual = hermanas.findIndex(({ id }) => id === categoria.id);
      if (actual >= 0) hermanas.splice(actual, 1);
      hermanas.splice(posicion ?? (actual >= 0 ? actual : hermanas.length), 0, categoria);
      return [
        ...lista.filter(({ id, padreId }) => padreId !== categoria.padreId && id !== categoria.id),
        ...hermanas,
      ];
    });
  }

  /** BACKEND: DELETE /categorias/{id} */
  eliminarCategoria(id: string): void {
    this.listaCategorias.update((lista) => lista.filter((categoria) => categoria.id !== id));
  }

  /** BACKEND: PUT /marcas/{id} o POST /marcas */
  guardarMarca(marca: Marca): void {
    this.listaMarcas.update((lista) =>
      lista.some(({ id }) => id === marca.id)
        ? lista.map((otra) => (otra.id === marca.id ? marca : otra))
        : [...lista, marca],
    );
  }

  /** BACKEND: DELETE /marcas/{id} */
  eliminarMarca(id: string): void {
    this.listaMarcas.update((lista) => lista.filter((marca) => marca.id !== id));
  }
}

// 0,3 − 0,1 da 0,19999…: deja los 3 decimales que guarda la base de datos
function sinSobras(cantidad: number): number {
  return Number(cantidad.toFixed(3));
}
