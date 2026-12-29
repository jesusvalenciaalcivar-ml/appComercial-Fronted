import { Sucursal } from './sucursal';

// BACKEND: todo este archivo es inventado, nada sale de la base de datos. Las reales llegan con la
// forma de sucursal.ts. Las pruebas usan estas: al conectar, que solo lo importen los .spec.ts

export const SUCURSALES: Sucursal[] = [
  {
    id: 's1',
    nombre: 'Matriz El Carmen',
    matriz: true,
    direccion: 'Av. Chone y Eloy Alfaro',
    ciudad: 'El Carmen',
    telefono: '05 266 1234',
    whatsapp: '098 111 2233',
    horario: 'Lun – Sáb 07:00 – 20:00 · Dom 08:00 – 14:00',
    ubicacion: { latitud: -0.27012, longitud: -79.45987 },
    recibePedidos: true,
    costoBase: 0.3,
    costoPorKm: 0.5,
    radioKm: 5,
    gratisDesde: 20,
    pedidoMinimo: 5,
  },
  {
    id: 's2',
    nombre: 'Sucursal Centro',
    matriz: false,
    direccion: 'Av. 3 de Julio, junto al mercado',
    ciudad: 'El Carmen',
    telefono: '05 266 5678',
    whatsapp: '098 444 5566',
    horario: 'Lun – Sáb 08:00 – 18:00',
    ubicacion: { latitud: -0.26655, longitud: -79.46321 },
    recibePedidos: true,
    costoBase: 0.3,
    costoPorKm: 0.5,
    radioKm: 3,
    gratisDesde: 20,
    pedidoMinimo: 5,
  },
];
