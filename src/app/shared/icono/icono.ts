import { Component, computed, input } from '@angular/core';

// Trazos propios en una cuadrícula de 24×24: sin librerías ni imágenes externas
const TRAZOS = {
  inicio: ['M3 10.5 12 3l9 7.5', 'M5 9v11h5v-6h4v6h5V9'],
  pedidos: [
    'M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2',
    'M9 2h6v4H9z',
    'M8 12h8',
    'M8 16h5',
  ],
  banco: ['M3 10 12 4l9 6', 'M5 10v8', 'M10 10v8', 'M14 10v8', 'M19 10v8', 'M3 20h18'],
  clientes: [
    'M9 3a4 4 0 1 1 0 8 4 4 0 1 1 0-8z',
    'M2 21a7 7 0 0 1 14 0',
    'M16 3.1a4 4 0 0 1 0 7.8',
    'M22 21a7 7 0 0 0-5-6.7',
  ],
  productos: ['M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z', 'M3 7.5 12 12l9-4.5', 'M12 12v9'],
  categorias: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h6v6h-6z'],
  ofertas: ['M3 12V3h9l9 9-9 9z', 'M7.5 7.5h.01'],
  stock: ['M12 2 2 7l10 5 10-5z', 'M2 12l10 5 10-5', 'M2 17l10 5 10-5'],
  calendario: ['M4 5h16v16H4z', 'M4 10h16', 'M8 3v4', 'M16 3v4'],
  movimientos: ['M4 8h14', 'M14 4l4 4-4 4', 'M20 16H6', 'M10 12l-4 4 4 4'],
  reportes: ['M3 3v18h18', 'M7 15l4-4 3 3 6-6'],
  sucursal: ['M3 9l1.5-5h15L21 9z', 'M5 9v11h14V9', 'M10 20v-5h4v5'],
  escudo: ['M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z'],
  ajustes: [
    'M4 6h9',
    'M17 6h3',
    'M15 4v4',
    'M4 12h3',
    'M11 12h9',
    'M9 10v4',
    'M4 18h11',
    'M19 18h1',
    'M17 16v4',
  ],
  buscar: ['M11 4a7 7 0 1 1 0 14 7 7 0 1 1 0-14z', 'M20 20l-4-4'],
  campana: ['M6 9a6 6 0 0 1 12 0c0 6 3 8 3 8H3s3-2 3-8', 'M10 20a2 2 0 0 0 4 0'],
  abajo: ['M6 9l6 6 6-6'],
  menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  dinero: [
    'M3 6h18v12H3z',
    'M12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 1 1 0-5z',
    'M7 12h.01',
    'M17 12h.01',
  ],
  reloj: ['M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18z', 'M12 7v5l3 2'],
  correo: ['M3 5h18v14H3z', 'M3 7l9 6 9-6'],
  documento: ['M6 3h8l5 5v13H6z', 'M14 3v5h5', 'M9 13h6', 'M9 17h6'],
  alerta: ['M12 3 2 20h20z', 'M12 10v4', 'M12 17h.01'],
  salir: ['M9 4H5v16h4', 'M14 8l4 4-4 4', 'M18 12H9'],
  ojo: ['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z', 'M12 9a3 3 0 1 1 0 6 3 3 0 1 1 0-6z'],
  descargar: ['M12 3v12', 'M7 10l5 5 5-5', 'M4 20h16'],
  camion: [
    'M2 5h12v12H2z',
    'M14 9h4l4 4v4h-8z',
    'M6.5 15a2 2 0 1 1 0 4 2 2 0 1 1 0-4z',
    'M17.5 15a2 2 0 1 1 0 4 2 2 0 1 1 0-4z',
  ],
  tarjeta: ['M3 5h18v14H3z', 'M3 10h18', 'M7 15h3'],
  anterior: ['M15 6l-6 6 6 6'],
  siguiente: ['M9 6l6 6-6 6'],
  listo: ['M5 12.5l4.5 4.5L19 7.5'],
  cerrar: ['M6 6l12 12', 'M18 6L6 18'],
  usuario: ['M12 3a4.5 4.5 0 1 1 0 9 4.5 4.5 0 1 1 0-9z', 'M4 21a8 8 0 0 1 16 0'],
  queso: ['M3 11 16 4c3 0 5 3 5 7z', 'M3 11h18v8H3z', 'M8 15h.01', 'M14 16h.01'],
  arroz: ['M3 12h18a9 9 0 0 1-18 0z', 'M6 12a6 6 0 0 1 12 0', 'M10 9h.01', 'M14 9h.01'],
  leche: ['M5 3h14l-2 18H7z', 'M6 9h12'],
  aceite: ['M8 2h8v4H8z', 'M6 6h12v15H6z', 'M9 11h6v5H9z'],
  huevo: ['M12 3c4 0 6.5 6 6.5 10.5a6.5 6.5 0 0 1-13 0C5.5 9 8 3 12 3z'],
  pan: ['M6 5h12a3.5 3.5 0 0 1 1 6.8V20H5v-8.2A3.5 3.5 0 0 1 6 5z', 'M9 20v-8'],
  bebida: ['M6 8h12l-1.5 13h-9z', 'M5 8h14', 'M12 8l1-5h3'],
  fruta: ['M5 4c1 8 6 13 15 13-2 3-6 4-9 3C6 18 3 11 5 4z', 'M5 4l2-1'],
  cafe: [
    'M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z',
    'M17 10h1.5a2.5 2.5 0 0 1 0 5H17',
    'M8 3v3',
    'M12 3v3',
  ],
  navidad: ['M12 2l5 7h-3l4 7H6l4-7H7z', 'M12 16v5'],
  fiesta: ['M3 21l5-12 7 7z', 'M12 3v3', 'M21 12h-3', 'M18 6l-3 3', 'M17 3h.01', 'M21 8h.01'],
  imagen: ['M4 5h16v14H4z', 'M4 16l5-5 4 4 2-2 5 4', 'M15 9h.01'],
  subir: ['M12 15V3', 'M7 8l5-5 5 5', 'M4 20h16'],
  mas: ['M12 5v14', 'M5 12h14'],
  lapiz: ['M4 20l1-4L16 5l3 3L8 19z', 'M14 7l3 3'],
  papelera: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 14h10l1-14', 'M10 11v6', 'M14 11v6'],
  ayuda: [
    'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18z',
    'M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7',
    'M12 17h.01',
  ],
} satisfies Record<string, string[]>;

/** Un nombre mal escrito no compila */
export type NombreIcono = keyof typeof TRAZOS;

/**
 * Uso: <app-icono nombre="camion" />. Toma el color y el tamaño del texto que lo rodea. Es decorativo:
 * si el botón no tiene texto, ponle aria-label al botón.
 */
@Component({
  selector: 'app-icono',
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      @for (trazo of trazos(); track $index) {
        <path [attr.d]="trazo" />
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex-shrink: 0;
      width: 1.25rem;
      height: 1.25rem;
    }

    svg {
      width: 100%;
      height: 100%;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
})
export class Icono {
  readonly nombre = input.required<NombreIcono>();
  protected readonly trazos = computed(() => TRAZOS[this.nombre()]);
}
