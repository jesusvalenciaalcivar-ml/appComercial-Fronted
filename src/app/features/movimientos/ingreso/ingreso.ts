import { CurrencyPipe } from '@angular/common';
import { Component, ElementRef, Injector, afterNextRender, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { haceDias } from '../../../shared/fecha';
import { Icono } from '../../../shared/icono/icono';
import { normalizar } from '../../../shared/lista/normalizar';
import { numero } from '../../../shared/numero';
import { Ingreso, TIPOS, codigo } from '../../../shared/productos/movimiento';
import { Presentacion, esElLote, leerCantidad } from '../../../shared/productos/producto';
import { ProductosService } from '../../../shared/productos/productos.service';

// Los números van como texto para aceptar «1,80» y «1.80»
const nuevaFila = (fb: NonNullableFormBuilder, { id, costo }: Presentacion) =>
  fb.group({
    presentacionId: id,
    lote: '',
    caducidad: '',
    cantidad: '',
    costo: costo?.toFixed(2) ?? '',
  });

/** Lo que llegó de un proveedor: suma al stock, crea los lotes y deja su movimiento */
@Component({
  selector: 'app-ingreso-mercaderia',
  imports: [CurrencyPipe, Icono, ReactiveFormsModule, RouterLink],
  templateUrl: './ingreso.html',
  styleUrls: [
    '../../../shared/pagina.css',
    '../../../shared/lista/lista.css',
    '../../../shared/formulario.css',
    './ingreso.css',
  ],
})
export class IngresoMercaderia {
  protected readonly servicio = inject(ProductosService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly injector = inject(Injector);
  private readonly elemento: HTMLElement = inject(ElementRef).nativeElement;

  protected readonly hoy = haceDias(0);
  protected readonly form = this.fb.group({
    tipo: this.fb.control<Ingreso['tipo']>('COMPRA'),
    // BACKEND: las sucursales deben llegar de la base de datos; hoy solo hay una
    sucursal: 'Matriz El Carmen',
    factura: '',
    fecha: this.hoy,
    productos: this.fb.array<ReturnType<typeof nuevaFila>>([]),
    observacion: '',
  });
  protected readonly productos = this.form.controls.productos;
  protected readonly TIPOS = TIPOS;

  // Los errores salen al intentar guardar, no mientras se llena por primera vez
  protected readonly intentado = signal(false);
  private guardado = false;

  /** Lo pregunta la ruta antes de salir de esta página */
  puedeSalir(): boolean {
    // Sin sesión hay que dejar ir al login sin preguntar nada
    if (!this.form.dirty || !this.auth.autenticado()) return true;
    return confirm('¿Salir sin guardar? Se perderá este ingreso.');
  }

  // ---------- Agregar productos ----------

  protected readonly errorBuscador = signal('');

  /** Al elegir uno de la lista el campo recibe su SKU de golpe; al teclear se espera el Enter */
  protected elegido(evento: Event, campo: HTMLInputElement): void {
    this.errorBuscador.set('');
    const escribiendo =
      evento instanceof InputEvent && evento.inputType !== 'insertReplacementText';
    if (!escribiendo && this.porSku(campo.value)) this.agregar(campo);
  }

  protected agregar(campo: HTMLInputElement): void {
    const buscado = campo.value.trim();
    if (!buscado) return;
    const exacta = this.porSku(buscado);
    const parecidas = this.servicio
      .existencias()
      .filter(({ producto, presentacion }) =>
        normalizar(`${producto.nombre} ${presentacion.descripcion} ${presentacion.sku}`).includes(
          normalizar(buscado),
        ),
      );
    if (!exacta && parecidas.length !== 1) {
      this.errorBuscador.set(
        parecidas.length
          ? `«${buscado}» coincide con ${parecidas.length}: elige uno de la lista o escribe su SKU.`
          : `Ningún producto activo coincide con «${buscado}».`,
      );
      return;
    }

    const { producto, presentacion } = exacta ?? parecidas[0];
    // Uno sin lotes va en una sola fila; con lotes pueden llegar dos distintos
    let indice = producto.controlaCaducidad
      ? -1
      : this.productos.getRawValue().findIndex((fila) => fila.presentacionId === presentacion.id);
    if (indice < 0) {
      this.productos.push(nuevaFila(this.fb, presentacion));
      this.form.markAsDirty();
      indice = this.productos.length - 1;
    }
    campo.value = '';
    this.errorBuscador.set('');
    this.enfocar(`[data-fila="${indice}"] input:enabled`);
  }

  protected quitar(indice: number): void {
    this.productos.removeAt(indice);
    this.form.markAsDirty();
    // La fila ya no existe: el cursor vuelve al buscador
    this.enfocar('#agregar');
  }

  private porSku(texto: string) {
    return this.servicio
      .existencias()
      .find(({ presentacion }) => presentacion.sku.toUpperCase() === texto.trim().toUpperCase());
  }

  private enfocar(selector: string): void {
    afterNextRender(() => this.elemento.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }

  // ---------- Cuentas ----------

  protected fila(indice: number) {
    return this.servicio.presentaciones().get(this.productos.at(indice).value.presentacionId!)!;
  }

  /** En centavos exactos; 0 mientras falte algún número */
  protected subtotal(indice: number): number {
    const { cantidad, costo } = this.productos.at(indice).getRawValue();
    return Math.round(numero(cantidad, 3) * numero(costo) * 100) / 100 || 0;
  }

  protected total(): number {
    return this.productos.controls.reduce((total, _, indice) => total + this.subtotal(indice), 0);
  }

  /** «Queso fresco y Yogur de mora» */
  protected conCaducidad(): string {
    const nombres = this.productos.controls
      .map((_, indice) => this.fila(indice).producto)
      .filter(({ controlaCaducidad }) => controlaCaducidad)
      .map(({ nombre }) => nombre);
    return new Intl.ListFormat('es').format(new Set(nombres));
  }

  // ---------- Revisar y guardar ----------

  protected problemaFecha(): string {
    const fecha = this.form.getRawValue().fecha;
    if (!fecha) return 'Elige la fecha.';
    return fecha > this.hoy ? 'No puede ser después de hoy.' : '';
  }

  /** Lo primero que está mal en una fila, y en qué campo */
  protected problema(indice: number): { campo: string; texto: string } | null {
    const filas = this.productos.getRawValue();
    const { presentacionId, caducidad, cantidad, costo } = filas[indice];
    const lote = filas[indice].lote.trim();
    const { producto, presentacion } = this.fila(indice);

    if (producto.controlaCaducidad) {
      if (!lote) return { campo: 'lote', texto: 'Escribe el código del lote, como L-1016.' };
      const repetido = filas
        .slice(0, indice)
        .some(
          (otra) =>
            otra.presentacionId === presentacionId &&
            otra.lote.trim().toUpperCase() === lote.toUpperCase(),
        );
      if (repetido) return { campo: 'lote', texto: 'Ese lote ya está en otra fila.' };
      if (!caducidad) return { campo: 'caducidad', texto: 'Elige la fecha de caducidad.' };
      if (caducidad < this.hoy) {
        return { campo: 'caducidad', texto: 'Ese lote ya venció: no se puede ingresar.' };
      }
      const actual = this.servicio.lotes().find((otro) => esElLote(otro, presentacionId, lote));
      if (actual && actual.caducidad !== caducidad) {
        const vence = actual.caducidad.split('-').reverse().join('/');
        return { campo: 'caducidad', texto: `Ese lote ya existe y vence el ${vence}.` };
      }
    }
    if (!(leerCantidad(cantidad, presentacion.unidad) > 0)) {
      return {
        campo: 'cantidad',
        texto: presentacion.unidad.decimales
          ? 'Escribe cuánto llegó, como 18,5.'
          : 'Escribe cuántas llegaron, sin decimales.',
      };
    }
    if (!(numero(costo) > 0)) {
      return { campo: 'costo', texto: 'Escribe el costo de cada una, como 1.80.' };
    }
    return null;
  }

  protected guardar(): void {
    // Con un doble clic no se suma dos veces
    if (this.guardado) return;
    const datos = this.form.getRawValue();
    const documento = datos.tipo === 'COMPRA' ? datos.factura.trim() : datos.observacion.trim();
    const filasBien = datos.productos.every((_, indice) => !this.problema(indice));

    if (!documento || this.problemaFecha() || !filasBien || !datos.productos.length) {
      this.intentado.set(true);
      this.enfocar('[aria-invalid="true"]');
      return;
    }

    this.guardado = true;
    // BACKEND: esperar la respuesta antes de volver a la lista; si falla, quedarse aquí
    const movimiento = this.servicio.ingresar({
      tipo: datos.tipo,
      documento: datos.tipo === 'COMPRA' ? `Fact. ${documento}` : documento,
      fecha: datos.fecha,
      sucursal: datos.sucursal,
      observacion: datos.tipo === 'COMPRA' ? datos.observacion.trim() : '',
      detalle: datos.productos.map((fila, indice) => {
        const { producto, presentacion } = this.fila(indice);
        return {
          presentacionId: fila.presentacionId,
          lote: producto.controlaCaducidad ? fila.lote.trim() : null,
          caducidad: fila.caducidad,
          cantidad: leerCantidad(fila.cantidad, presentacion.unidad),
          costo: numero(fila.costo),
        };
      }),
    });
    this.form.markAsPristine();
    void this.router.navigateByUrl('/movimientos', {
      info: `El ingreso se guardó como ${codigo(movimiento.numero)} y sumó al stock.`,
    });
  }
}
