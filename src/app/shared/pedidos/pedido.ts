import { EstadoPedido } from '../estado-pedido/estado-pedido';
import { NombreIcono } from '../icono/icono';

// BACKEND: este archivo es el contrato. Así deben llegar los pedidos; al lado de cada dato está la
// tabla y la columna de donde sale. Los montos son números (12.45), no texto.

// Los códigos de la base de datos: metodo_pago y el estado de la tabla pago
export type MetodoPago = 'EFECTIVO' | 'TRANSFERENCIA' | 'TARJETA';
export type EstadoPago = 'PENDIENTE' | 'EN_REVISION' | 'APROBADO' | 'RECHAZADO' | 'REEMBOLSADO';

/** Una línea del pedido (tabla pedido_detalle) */
export interface Producto {
  /** nombre_producto */
  nombre: string;
  /** La presentación, «Funda 5 lb»: producto_variante.descripcion */
  detalle: string;
  /** No existe en la base de datos: se elige aquí según la categoría, o se cambia por la foto */
  icono: NombreIcono;
  /** Puede tener decimales: 1.5 lb */
  cantidad: number;
  /** «lb» si se vende por peso; vacío si se vende por unidad */
  unidad: string;
  /** precio_unitario, antes del descuento */
  precio: number;
  /** descuento_unitario; 0 si no tiene oferta */
  descuento: number;
  /** Ya con el descuento */
  subtotal: number;
}

/** Quien hizo el pedido (tabla usuario) */
export interface Cliente {
  nombres: string;
  apellidos: string;
  /** usuario.email */
  correo: string;
  telefono: string;
  /** Cuántos pedidos ha hecho en total */
  pedidos: number;
  /** El mes en que se registró, «marzo»: usuario.fecha_creacion */
  desde: string;
}

/** A dónde se lleva (tabla entrega) */
export interface Domicilio {
  /** direccion_texto */
  direccion: string;
  referencia: string;
  /** distancia_km */
  km: number;
  /** El nombre de quien lo lleva (repartidor_id); null si aún no se elige */
  repartidor: string | null;
}

/**
 * Lo que el cliente envía al pagar por transferencia (tabla pago).
 * BACKEND: numero, monto, fecha y desde todavía no tienen columna; ver el README.
 */
export interface Comprobante {
  /** El número que da el banco; sirve para detectar un comprobante usado dos veces */
  numero: string;
  /** Lo que dice el comprobante; se compara con el total del pedido */
  monto: number;
  /** Cuándo se hizo la transferencia: «19/10/2026 12:07» */
  fecha: string;
  /** La cuenta del cliente, sin mostrarla completa: «****8812» */
  desde: string;
  /** La cuenta del comercio a la que transfirió (tabla cuenta_bancaria) */
  cuenta: { banco: string; tipo: string; numero: string };
  /** La hora en que el cliente lo subió: «12:09» */
  enviado: string;
  /** Con datos reales se calcula aquí a partir de la fecha; un número fijo se queda viejo */
  haceMinutos: number;
}

/** Un pedido completo (tabla pedido y las que dependen de ella) */
export interface Pedido {
  /** El que ve el cliente, #1063; también va en la dirección de la página */
  numero: number;
  /** «12:05». BACKEND: llegará la fecha completa (fecha_creacion) y la hora se saca de ella */
  hora: string;
  estado: EstadoPedido;
  cliente: Cliente;
  productos: Producto[];
  /** null: el cliente lo retira en la sucursal */
  domicilio: Domicilio | null;
  metodoPago: MetodoPago;
  /** pago.estado. Es distinto del estado del pedido: puede estar «Listo» y sin cobrar */
  estadoPago: EstadoPago;
  /** null: no paga por transferencia */
  comprobante: Comprobante | null;
  /** Por qué se rechazó la transferencia (pago.observacion, máximo 250 letras) */
  motivoRechazo: string | null;
  /** Con cuánto paga si es en efectivo; null en los demás métodos */
  pagaCon: number | null;
  /** Antes de descuentos; total = subtotal - ahorro + envio */
  subtotal: number;
  /** pedido.descuento */
  ahorro: number;
  /** pedido.costo_envio */
  envio: number;
  total: number;
  /** Del más antiguo al más nuevo (tabla pedido_historial); detalle dice quién hizo el cambio */
  historial: { estado: EstadoPedido; hora: string; detalle: string }[];
}

/** Cómo se muestra cada método de pago */
export const METODOS: Record<MetodoPago, { texto: string; icono: NombreIcono }> = {
  EFECTIVO: { texto: 'Contra entrega', icono: 'dinero' },
  TRANSFERENCIA: { texto: 'Transferencia', icono: 'banco' },
  TARJETA: { texto: 'Tarjeta', icono: 'tarjeta' },
};

/** Cómo se escribe cada estado del pago */
export const ESTADOS_PAGO: Record<EstadoPago, string> = {
  PENDIENTE: 'Pendiente',
  EN_REVISION: 'Por verificar',
  APROBADO: 'Aprobado',
  RECHAZADO: 'Rechazado',
  REEMBOLSADO: 'Reembolsado',
};

/** El botón verde: a qué estado lleva, qué dice y su icono */
interface Paso {
  estado: EstadoPedido;
  accion: string;
  icono: NombreIcono;
}

/**
 * El estado que sigue y el botón que lleva a él; null cuando el pedido ya terminó.
 *
 * A domicilio: Pendiente → Confirmado → En preparación → Listo → En camino → Entregado.
 * Retiro en sucursal: igual, pero sin «En camino».
 *
 * BACKEND: esto solo dibuja el botón. El backend debe comprobar otra vez que el cambio es válido.
 */
export function siguientePaso(pedido: Pedido): Paso | null {
  const entregar: Paso = { estado: 'ENTREGADO', accion: 'Marcar como entregado', icono: 'listo' };
  switch (pedido.estado) {
    case 'PENDIENTE':
      return {
        estado: 'CONFIRMADO',
        accion: 'Confirmar pedido',
        icono: 'listo',
      };
    case 'CONFIRMADO':
      return { estado: 'EN_PREPARACION', accion: 'Empezar preparación', icono: 'pedidos' };
    case 'EN_PREPARACION':
      return { estado: 'LISTO', accion: 'Marcar como listo', icono: 'productos' };
    case 'LISTO':
      // Si lo retiran en la sucursal no hay viaje
      return pedido.domicilio
        ? { estado: 'EN_CAMINO', accion: 'Enviar con repartidor', icono: 'camion' }
        : entregar;
    case 'EN_CAMINO':
      return entregar;
    case 'ENTREGADO':
    case 'CANCELADO':
      return null;
  }
}
