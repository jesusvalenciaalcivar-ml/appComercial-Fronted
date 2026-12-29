import { Component, computed, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Icono } from '../icono/icono';

/**
 * Un campo de texto con su nombre arriba y su error abajo, enlazados para el lector de pantalla:
 * <app-campo clave="nombre" rotulo="Nombre" [control]="form.controls.nombre" [error]="…" />
 */
@Component({
  selector: 'app-campo',
  imports: [Icono, ReactiveFormsModule],
  template: `
    <div class="campo">
      <label [for]="clave()">{{ rotulo() }}</label>
      @let como = forma();
      <span [class]="como">
        @if (como === 'reloj' || como === 'correo') {
          <app-icono [nombre]="como" />
        }
        <input
          [id]="clave()"
          [formControl]="control()"
          [attr.maxlength]="largo()"
          [attr.inputmode]="teclado()"
          [attr.placeholder]="ejemplo() || null"
          autocomplete="off"
          [attr.aria-invalid]="!!error() || null"
          [attr.aria-describedby]="error() ? 'error-' + clave() : null"
        />
      </span>
      @if (error()) {
        <p [id]="'error-' + clave()" class="error">{{ error() }}</p>
      }
    </div>
  `,
  styleUrls: ['../formulario.css', './campo.css'],
})
export class Campo {
  /** El id del campo: no se puede repetir en la misma pantalla */
  readonly clave = input.required<string>();
  readonly rotulo = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  readonly error = input('');
  /** Cuántas letras acepta, según su columna en la base de datos */
  readonly largo = input(100);
  /** Lo que se ve en gris mientras está vacío */
  readonly ejemplo = input('');
  /** «$» delante, «km» detrás, o el icono de un reloj o de un sobre delante */
  readonly forma = input<'' | 'dolares' | 'km' | 'reloj' | 'correo'>('');
  /** Qué teclado abre el celular */
  readonly tipo = input<'text' | 'email' | 'tel' | 'numeric'>('text');

  protected readonly teclado = computed(() =>
    this.forma() === 'dolares' || this.forma() === 'km' ? 'decimal' : this.tipo(),
  );
}
