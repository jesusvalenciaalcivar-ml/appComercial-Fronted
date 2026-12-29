import { Component, ElementRef, computed, inject, model, signal } from '@angular/core';
import { Punto } from '../../shared/sucursales/sucursal';

/** Cada pieza del mapa es una imagen de 256 × 256 px */
const LADO = 256;
const ACERCAMIENTO = { minimo: 5, maximo: 18 };
const FLECHAS: Record<string, [number, number]> = {
  ArrowUp: [0, -8],
  ArrowDown: [0, 8],
  ArrowLeft: [-8, 0],
  ArrowRight: [8, 0],
};

/**
 * Un mapa con un pin para marcar un lugar: se arrastra o, con el teclado, se mueve con las flechas.
 * El pin siempre está en el centro; al soltarlo, el mapa se corre.
 *
 * shortcut: las imágenes vienen de OpenStreetMap, gratis y sin clave, pero solo para poco uso, como el
 * de este panel. Para la app de los clientes hay que contratar un servicio de mapas.
 */
@Component({
  selector: 'app-mapa',
  templateUrl: './mapa.html',
  styleUrl: './mapa.css',
})
export class Mapa {
  readonly punto = model.required<Punto>();

  private readonly elemento: HTMLElement = inject(ElementRef).nativeElement;
  protected readonly limites = ACERCAMIENTO;
  protected readonly acercamiento = signal(16);
  /** Cuánto se ha movido el pin mientras se arrastra, en píxeles */
  protected readonly corrido = signal({ x: 0, y: 0 });
  private inicio: { x: number; y: number } | null = null;

  /** Las imágenes que rodean al pin, y a cuántos píxeles de él va cada una */
  protected readonly piezas = computed(() => {
    const centro = aPixeles(this.punto(), this.acercamiento());
    const columna = Math.floor(centro.x / LADO);
    const fila = Math.floor(centro.y / LADO);
    return [-1, 0, 1].flatMap((dy) =>
      [-2, -1, 0, 1, 2].map((dx) => ({
        url: `https://tile.openstreetmap.org/${this.acercamiento()}/${columna + dx}/${fila + dy}.png`,
        x: (columna + dx) * LADO - centro.x,
        y: (fila + dy) * LADO - centro.y,
      })),
    );
  });

  protected tomar(evento: PointerEvent, pin: HTMLElement): void {
    // El pin sigue al dedo o al ratón aunque se salga de él
    pin.setPointerCapture(evento.pointerId);
    this.inicio = { x: evento.clientX, y: evento.clientY };
  }

  protected arrastrar({ clientX, clientY }: PointerEvent): void {
    if (!this.inicio) return;
    // Sin salirse del mapa: ahí dejaría de verse
    const { clientWidth, clientHeight } = this.elemento.querySelector('.mapa')!;
    const entre = (valor: number, tope: number) => Math.max(-tope, Math.min(tope, valor));
    this.corrido.set({
      x: entre(clientX - this.inicio.x, clientWidth / 2),
      y: entre(clientY - this.inicio.y, clientHeight / 2),
    });
  }

  protected soltar(guardar: boolean): void {
    const { x, y } = this.corrido();
    this.inicio = null;
    this.corrido.set({ x: 0, y: 0 });
    if (guardar && (x || y)) this.mover(x, y);
  }

  protected conFlechas(evento: KeyboardEvent): void {
    const paso = FLECHAS[evento.key];
    if (!paso) return;
    // Sin esto, la flecha también movería la página
    evento.preventDefault();
    this.mover(...paso);
  }

  private mover(x: number, y: number): void {
    const centro = aPixeles(this.punto(), this.acercamiento());
    this.punto.set(aPunto({ x: centro.x + x, y: centro.y + y }, this.acercamiento()));
  }
}

// Las dos cuentas de siempre de los mapas web (proyección de Mercator): el mundo entero es un
// cuadrado que mide 256 px sin acercar, y el doble con cada acercamiento
function aPixeles({ latitud, longitud }: Punto, acercamiento: number) {
  const mundo = LADO * 2 ** acercamiento;
  const seno = Math.sin((latitud * Math.PI) / 180);
  return {
    x: ((longitud + 180) / 360) * mundo,
    y: (0.5 - Math.log((1 + seno) / (1 - seno)) / (4 * Math.PI)) * mundo,
  };
}

function aPunto({ x, y }: { x: number; y: number }, acercamiento: number): Punto {
  const mundo = LADO * 2 ** acercamiento;
  const latitud = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / mundo))) * 180) / Math.PI;
  // 6 decimales, como la columna: son unos 10 cm
  return {
    latitud: Number(latitud.toFixed(6)),
    longitud: Number(((x / mundo) * 360 - 180).toFixed(6)),
  };
}
