import { Component, computed, input, model } from '@angular/core';
import { Icono } from '../icono/icono';

/** Cuántas filas muestra cada página de una lista */
export const POR_PAGINA = 10;

/**
 * El pie de una lista: «Mostrando 1–10 de 214 productos» y los botones de página.
 * Lo que se ponga dentro sale después del total.
 * Uso: <app-paginador [(pagina)]="pagina" [total]="filtrados().length" nombre="productos" />
 */
@Component({
  selector: 'app-paginador',
  imports: [Icono],
  template: `
    @if (total()) {
      <footer>
        <p aria-live="polite">
          Mostrando {{ desde() + 1 }}–{{ hasta() }} de {{ total() }} {{ nombre() }}<ng-content />
        </p>
        <nav [attr.aria-label]="'Páginas de ' + nombre()">
          <button
            type="button"
            aria-label="Página anterior"
            [disabled]="pagina() === 1"
            (click)="pagina.set(pagina() - 1)"
          >
            <app-icono nombre="anterior" />
          </button>
          @for (numero of numeros(); track numero) {
            @if (numero - (numeros()[$index - 1] ?? 0) > 1) {
              <span>…</span>
            }
            <button
              type="button"
              [attr.aria-label]="'Página ' + numero"
              [attr.aria-current]="numero === pagina() ? 'page' : null"
              (click)="pagina.set(numero)"
            >
              {{ numero }}
            </button>
          }
          <button
            type="button"
            aria-label="Página siguiente"
            [disabled]="pagina() === ultima()"
            (click)="pagina.set(pagina() + 1)"
          >
            <app-icono nombre="siguiente" />
          </button>
        </nav>
      </footer>
    }
  `,
  styles: `
    footer {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.75rem 1.25rem;
      border-top: 1px solid var(--color-borde);
      font-size: 0.8rem;
    }

    p {
      margin: 0;
      color: var(--color-texto-suave);
    }

    nav {
      display: flex;
      gap: 0.25rem;
    }

    span {
      align-self: end;
      padding: 0 0.25rem;
    }

    button {
      display: grid;
      place-items: center;
      min-width: 2rem;
      height: 2rem;
      border: 1px solid var(--color-borde);
      border-radius: 0.5rem;
      background: #fff;
      color: var(--color-texto);
      font: inherit;
      font-weight: 700;
      cursor: pointer;
    }

    app-icono {
      width: 1rem;
      height: 1rem;
    }

    button:disabled {
      opacity: 0.45;
      cursor: default;
    }

    [aria-current] {
      border-color: var(--color-marca);
      background: var(--color-marca);
      color: #fff;
    }
  `,
})
export class Paginador {
  readonly pagina = model.required<number>();
  readonly total = input.required<number>();
  /** Lo que se cuenta, en plural: «pedidos» */
  readonly nombre = input.required<string>();

  protected readonly ultima = computed(() => Math.ceil(this.total() / POR_PAGINA));
  protected readonly desde = computed(() => (this.pagina() - 1) * POR_PAGINA);
  protected readonly hasta = computed(() => Math.min(this.desde() + POR_PAGINA, this.total()));

  // La primera, la última y las vecinas de la actual: 1 2 3 … 22
  protected readonly numeros = computed(() => {
    const ultima = this.ultima();
    const centro = Math.min(Math.max(this.pagina(), 2), ultima - 1);
    return Array.from({ length: ultima }, (_, i) => i + 1).filter(
      (numero) => numero === 1 || numero === ultima || Math.abs(numero - centro) <= 1,
    );
  });
}
