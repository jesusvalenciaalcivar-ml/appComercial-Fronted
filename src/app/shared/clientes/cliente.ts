// BACKEND: este archivo es el contrato de los clientes (tabla usuario, con rol CLIENTE)

/** Lo que llega de un cliente dentro de cada pedido */
export interface Cliente {
  id: string;
  nombres: string;
  apellidos: string;
  /** usuario.email */
  correo: string;
  telefono: string;
  /** Cuántos pedidos ha hecho, sin contar los cancelados */
  pedidos: number;
  /** El mes en que se registró, «marzo»: usuario.fecha_creacion */
  desde: string;
}

/** Un cliente en la lista de Clientes, con lo que ha comprado */
export interface ClienteConCompras extends Omit<Cliente, 'desde'> {
  /** usuario.fecha_creacion, solo el día: «2026-03-12» */
  registrado: string;
  /** La suma de pedido.total, sin los cancelados */
  total: number;
  /** El día del último pedido que no se canceló; null si no tiene ninguno */
  ultimoPedido: string | null;
  /** usuario.activo: si puede entrar a la app y comprar */
  activo: boolean;
}
