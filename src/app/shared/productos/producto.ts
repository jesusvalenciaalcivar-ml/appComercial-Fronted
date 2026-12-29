import { NombreIcono } from '../icono/icono';
import { decimal, numero } from '../numero';

// BACKEND: este archivo es el contrato. Así deben llegar los productos; al lado de cada dato está la
// tabla y la columna de donde sale. Los montos y las cantidades son números (2.5), no texto.

/** Tabla categoria. Llegan en el orden en que salen en la app (columna orden) */
export interface Categoria {
  id: string;
  nombre: string;
  /** La que la contiene (categoria_padre_id); null si es de las principales */
  padreId: string | null;
  /** Si se ve en la app. Al apagar una principal se esconden también las que tiene dentro */
  activa: boolean;
  /** BACKEND: solo para las de ejemplo. La tabla tiene imagen_url: mostrar esa imagen */
  icono?: NombreIcono;
}

/** Tabla marca */
export interface Marca {
  id: string;
  nombre: string;
  activa: boolean;
}

/** Tabla unidad_medida. corta es su código en minúsculas, como se ve junto al stock: «lb» */
export interface Unidad {
  id: string;
  nombre: string;
  corta: string;
  /** Si se puede vender o contar una parte: 18,5 lb sí, 2,5 und no (permite_decimales) */
  decimales: boolean;
}

/** Tabla producto_imagen. icono es solo para los productos de ejemplo, que no tienen foto */
export interface Imagen {
  url?: string;
  icono?: NombreIcono;
}

/** Cada forma en que se vende: por libra, bloque de 2 lb… (tabla producto_variante) */
export interface Presentacion {
  id: string;
  /** Su código; no se repite en todo el catálogo */
  sku: string;
  descripcion: string;
  unidad: Unidad;
  /** BACKEND: no tiene columna todavía. Cuánto trae: 2 para «Bloque 2 lb» */
  contenido: number;
  precio: number;
  /** Lo que le cuesta al comercio; null si no se sabe. Solo para el panel, no para la app */
  costo: number | null;
  activa: boolean;
  /** stock.cantidad de la sucursal elegida. Se cambia en la sección Stock, no en el formulario */
  stock: number;
  /** stock.stock_minimo: con esto o menos sale en rojo */
  minimo: number;
  /** stock.fecha_actualizacion, como «2026-12-29T09:12:00-05:00»; null si nunca ha tenido */
  ultimoMovimiento: string | null;
}

/** Un producto con todas sus presentaciones; siempre tiene al menos una (tabla producto) */
export interface Producto {
  id: string;
  nombre: string;
  descripcion: string;
  categoriaId: string;
  /** null si no tiene marca */
  marcaId: string | null;
  /** BACKEND: no tiene columna todavía. Si pide lote y fecha al ingresar mercadería */
  controlaCaducidad: boolean;
  destacado: boolean;
  /** Si se ve en la app de los clientes */
  activo: boolean;
  /** La primera es la principal (producto_imagen.orden) */
  imagenes: Imagen[];
  presentaciones: Presentacion[];
}

/** Lo que entró junto y vence el mismo día (tabla lote). Solo los que tienen fecha de caducidad */
export interface Lote {
  id: string;
  /** codigo_lote, el que viene impreso: «L-1012» */
  codigo: string;
  /** variante_id */
  presentacionId: string;
  /** El nombre de la sucursal (sucursal_id) */
  sucursal: string;
  /** Lo que queda sin vender, no lo que entró */
  cantidad: number;
  /** fecha_caducidad, solo el día: «2026-12-30» */
  caducidad: string;
}

/** El mismo código en otra presentación es otro lote. Sin importar mayúsculas */
export function esElLote(lote: Lote, presentacionId: string, codigo: string): boolean {
  return (
    lote.presentacionId === presentacionId && lote.codigo.toUpperCase() === codigo.toUpperCase()
  );
}

/** «18,5 lb»; lo que se cuenta por unidad va sin ella, como en el diseño */
export function cantidad(valor: number, unidad: Unidad): string {
  return unidad.decimales ? `${decimal(valor)} ${unidad.corta}` : decimal(valor);
}

/** Lo que se escribió en un campo; NaN si no sirve o si tiene decimales y se cuenta por unidad */
export function leerCantidad(texto: string, unidad: Unidad): number {
  const valor = numero(texto, 3);
  return unidad.decimales || Number.isInteger(valor) ? valor : NaN;
}

/** Al llegar justo al mínimo ya cuenta como bajo. Una presentación apagada no avisa */
export function stockBajo({ activa, stock, minimo }: Presentacion): boolean {
  return activa && stock <= minimo;
}

/** La presentación que se ve en la lista: la que tiene poco stock, si hay; si no, la primera activa */
export function principal({ presentaciones }: Producto): Presentacion {
  return (
    presentaciones.find(stockBajo) ??
    presentaciones.find((presentacion) => presentacion.activa) ??
    presentaciones[0]
  );
}

/** La más barata entre las que se venden */
export function masBarata({ presentaciones }: Producto): Presentacion {
  const activas = presentaciones.filter((presentacion) => presentacion.activa);
  return (activas.length ? activas : presentaciones).reduce((una, otra) =>
    otra.precio < una.precio ? otra : una,
  );
}
