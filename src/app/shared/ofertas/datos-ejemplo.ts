import { haceDias } from '../fecha';
import { PRODUCTOS } from '../productos/datos-ejemplo';
import { Oferta } from './oferta';

// BACKEND: todo este archivo es inventado, nada sale de la base de datos. Al conectar, que solo lo
// importen los .spec.ts

const todos = PRODUCTOS.map(({ id }) => id);
const idsDe = (...nombres: string[]) =>
  PRODUCTOS.filter(({ nombre }) => nombres.includes(nombre)).map(({ id }) => id);

// Las fechas se mueven con el día de hoy para que cada una conserve el estado del diseño
const hoy = haceDias(0);
const anio = Number(hoy.slice(0, 4));
const mes = hoy.slice(0, 8);
const finDeMes = new Date(anio, Number(hoy.slice(5, 7)), 0).getDate();
const navidad = hoy < `${anio}-12-15` ? anio : anio + 1;
const octubre = hoy > `${anio}-10-07` ? anio : anio - 1;

export const OFERTAS: Oferta[] = [
  {
    id: 'o1',
    nombre: 'Feria del queso',
    tipo: 'PORCENTAJE',
    valor: 15,
    desde: `${haceDias(3)}T00:00`,
    hasta: `${haceDias(-3)}T23:59`,
    encendida: true,
    productoIds: idsDe('Queso fresco', 'Yogur de mora', 'Manjar de leche'),
    banner: null,
    enInicio: true,
    color: 'rojo',
    icono: 'queso',
  },
  {
    id: 'o2',
    nombre: 'Despensa del mes',
    tipo: 'PORCENTAJE',
    valor: 10,
    desde: `${mes}01T00:00`,
    hasta: `${mes}${finDeMes}T23:59`,
    encendida: true,
    // Aceite y los que en la lista de productos van después de los 10 del diseño
    productoIds: idsDe(
      'Aceite vegetal',
      'Atún en agua',
      'Avena en hojuelas',
      'Lenteja',
      'Harina de trigo',
      'Café molido',
      'Fideo tallarín',
      'Galletas de sal',
      'Pan integral',
      'Jugo de naranja',
      'Agua sin gas',
      'Plátano verde',
      'Tomate riñón',
      'Limón sutil',
    ),
    banner: null,
    enInicio: true,
    color: 'azul',
    icono: 'arroz',
  },
  {
    id: 'o3',
    nombre: 'Café de Manabí',
    tipo: 'MONTO_FIJO',
    valor: 0.26,
    desde: `${haceDias(2)}T00:00`,
    hasta: `${haceDias(-5)}T23:59`,
    encendida: true,
    productoIds: idsDe('Café molido', 'Galletas de sal'),
    banner: null,
    enInicio: true,
    color: 'cafe',
    icono: 'cafe',
  },
  {
    id: 'o4',
    nombre: 'Navidad Don Diego',
    tipo: 'PORCENTAJE',
    valor: 20,
    desde: `${navidad}-12-15T00:00`,
    hasta: `${navidad}-12-25T23:59`,
    encendida: true,
    productoIds: todos.slice(0, 22),
    banner: null,
    enInicio: true,
    color: 'verde',
    icono: 'navidad',
  },
  {
    id: 'o5',
    nombre: 'Fiestas de octubre',
    tipo: 'PORCENTAJE',
    valor: 5,
    desde: `${octubre}-10-01T00:00`,
    hasta: `${octubre}-10-07T23:59`,
    encendida: false,
    productoIds: todos,
    banner: null,
    enInicio: true,
    color: 'rojo',
    icono: 'fiesta',
  },
];
