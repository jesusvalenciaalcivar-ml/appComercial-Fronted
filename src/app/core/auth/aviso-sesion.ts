import { Component, inject } from '@angular/core';
import { AuthService } from './auth.service';

// Va en el marco del panel (core/layout) para verse en todas sus páginas; sticky: no tapa
// la barra de arriba y sigue a la vista aunque bajes por la página
@Component({
  selector: 'app-aviso-sesion',
  template: `
    @switch (auth.aviso()) {
      @case ('inactividad') {
        <p class="aviso" role="alert">
          Tu sesión se cerrará en menos de 5 minutos por inactividad. Mueve el ratón o pulsa una
          tecla para seguir conectado.
        </p>
      }
      @case ('expirada') {
        <p class="aviso" role="alert">
          Tu sesión se cerrará en menos de 5 minutos porque llegó al máximo de 8 horas. Guarda tu
          trabajo.
        </p>
      }
    }
  `,
  styles: `
    .aviso {
      position: sticky;
      top: 0;
      z-index: 10;
      margin: 0;
      padding: 0.75rem 1rem;
      background: #fef3c7;
      color: #78350f;
      font-size: 0.875rem;
      font-weight: 600;
      text-align: center;
    }
  `,
})
export class AvisoSesion {
  protected readonly auth = inject(AuthService);
}
