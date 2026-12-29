import { Cuenta, Opcion } from './ajustes';

// BACKEND: las cuentas son inventadas. De las formas de pago y de entrega llegan el código, el nombre
// y si están activas; el icono y el detalle se quedan aquí. Las pruebas usan estos datos

export const METODOS_DE_PAGO: Opcion[] = [
  {
    codigo: 'TARJETA',
    nombre: 'Tarjeta (pasarela de pago)',
    detalle: 'Payphone · comisión según contrato',
    icono: 'tarjeta',
    activa: true,
  },
  {
    codigo: 'TRANSFERENCIA',
    nombre: 'Transferencia bancaria',
    detalle: 'Requiere comprobante · verificación manual',
    icono: 'banco',
    activa: true,
  },
  {
    codigo: 'EFECTIVO',
    nombre: 'Pago contra entrega',
    detalle: 'El repartidor cobra en efectivo',
    icono: 'dinero',
    activa: true,
  },
];

export const TIPOS_DE_ENTREGA: Opcion[] = [
  {
    codigo: 'DOMICILIO',
    nombre: 'Entrega a domicilio',
    detalle: 'Requiere dirección en el mapa',
    icono: 'camion',
    activa: true,
  },
  {
    codigo: 'RETIRO',
    nombre: 'Retiro en el local',
    detalle: 'Sin costo de envío',
    icono: 'sucursal',
    activa: true,
  },
];

const cuenta = (
  id: string,
  banco: string,
  tipo: Cuenta['tipo'],
  numero: string,
  visible = true,
): Cuenta => ({
  id,
  banco,
  tipo,
  numero,
  titular: 'Comercial Don Diego',
  identificacion: '1300000000001',
  visible,
});
export const CUENTAS: Cuenta[] = [
  cuenta('b1', 'Banco Pichincha', 'Ahorros', '2204556671'),
  cuenta('b2', 'Banco del Pacífico', 'Corriente', '0761234590'),
  cuenta('b3', 'Banco Guayaquil', 'Ahorros', '0033218876', false),
];
