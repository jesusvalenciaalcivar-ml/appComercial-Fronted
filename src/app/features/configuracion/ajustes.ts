import { NombreIcono } from '../../shared/icono/icono';

// BACKEND: este archivo es el contrato de Configuración. Las unidades están en
// shared/productos/producto.ts

/** Una forma de pagar o de recibir el pedido (tablas metodo_pago y tipo_entrega) */
export interface Opcion {
  /** «TRANSFERENCIA», «DOMICILIO»… Con él se elige el icono y el detalle, que no tienen columna */
  codigo: string;
  nombre: string;
  detalle: string;
  icono: NombreIcono;
  /** Si el cliente la puede elegir en la app (activo) */
  activa: boolean;
}

/** Donde los clientes pagan por transferencia (tabla cuenta_bancaria) */
export interface Cuenta {
  id: string;
  banco: string;
  /** tipo_cuenta */
  tipo: 'Ahorros' | 'Corriente';
  /** numero_cuenta, como texto: puede empezar con ceros */
  numero: string;
  titular: string;
  /** identificacion_titular: la cédula o el RUC */
  identificacion: string;
  /** Si sale en la app (activo) */
  visible: boolean;
}
