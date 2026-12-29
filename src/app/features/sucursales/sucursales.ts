import { CurrencyPipe } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { Campo } from '../../shared/campo/campo';
import { Icono } from '../../shared/icono/icono';
import { normalizar } from '../../shared/lista/normalizar';
import { decimal, numero } from '../../shared/numero';
import { ReglasDeEnvio, Sucursal, costoDeEnvio } from '../../shared/sucursales/sucursal';
import { SucursalesService } from '../../shared/sucursales/sucursales.service';
import { Mapa } from './mapa';

/** Los campos de texto del formulario */
const CAMPOS = [
  'nombre',
  'direccion',
  'ciudad',
  'telefono',
  'whatsapp',
  'horario',
  'costoBase',
  'costoPorKm',
  'radioKm',
  'gratisDesde',
  'pedidoMinimo',
] as const;
const REGLAS = CAMPOS.slice(6);

/** Donde se abre el mapa si todavía no hay ninguna sucursal */
const EL_CARMEN = { latitud: -0.27012, longitud: -79.45987 };

/** La lista de sucursales y, al lado, los datos de la elegida y lo que cobra por el envío */
@Component({
  selector: 'app-sucursales',
  imports: [Campo, CurrencyPipe, Icono, Mapa, ReactiveFormsModule],
  templateUrl: './sucursales.html',
  styleUrls: ['../../shared/pagina.css', '../../shared/formulario.css', './sucursales.css'],
})
export class Sucursales {
  protected readonly servicio = inject(SucursalesService);
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  private readonly elemento: HTMLElement = inject(ElementRef).nativeElement;

  // Lo último que se hizo, para decirlo arriba
  protected readonly aviso = signal('');
  // Los errores salen al intentar guardar, no mientras se llena por primera vez
  protected readonly intentado = signal(false);

  /** null al crear una nueva */
  protected readonly idElegida = signal<string | null>(this.servicio.sucursales()[0]?.id ?? null);
  protected readonly elegida = computed(
    () => this.servicio.sucursales().find(({ id }) => id === this.idElegida()) ?? null,
  );
  protected readonly form = inject(NonNullableFormBuilder).group(this.valores());

  // ---------- Elegir otra ----------

  /** Lo pregunta la ruta antes de salir de esta página, y también al elegir otra sucursal */
  puedeSalir(): boolean {
    // Sin sesión hay que dejar ir al login sin preguntar nada
    if (!this.form.dirty || !this.auth.autenticado()) return true;
    return confirm('¿Salir sin guardar? Se perderán los cambios de esta sucursal.');
  }

  /** Muestra una sucursal, o el formulario vacío si es null */
  protected elegir(id: string | null): void {
    if (!this.puedeSalir()) return;
    this.aviso.set('');
    this.cargar(id);
    if (!id) this.enfocar('#nombre');
  }

  private cargar(id: string | null): void {
    this.idElegida.set(id);
    this.intentado.set(false);
    this.form.reset(this.valores());
  }

  /** Lo que se escribe en el formulario: los montos van como texto, para aceptar «0,50» y «0.50» */
  private valores() {
    const sucursal = this.elegida();
    return {
      nombre: sucursal?.nombre ?? '',
      direccion: sucursal?.direccion ?? '',
      ciudad: sucursal?.ciudad ?? '',
      telefono: sucursal?.telefono ?? '',
      whatsapp: sucursal?.whatsapp ?? '',
      horario: sucursal?.horario ?? '',
      ubicacion: sucursal?.ubicacion ?? this.servicio.sucursales()[0]?.ubicacion ?? EL_CARMEN,
      recibePedidos: sucursal?.recibePedidos ?? true,
      costoBase: sucursal?.costoBase.toFixed(2) ?? '',
      costoPorKm: sucursal?.costoPorKm.toFixed(2) ?? '',
      // Sin decimal(): con miles pondría un punto que después no se podría leer
      radioKm: sucursal?.radioKm?.toString() ?? '',
      gratisDesde: sucursal?.gratisDesde?.toFixed(2) ?? '',
      pedidoMinimo: sucursal?.pedidoMinimo.toFixed(2) ?? '',
    };
  }

  protected ubicar(ubicacion: Sucursal['ubicacion']): void {
    this.form.controls.ubicacion.setValue(ubicacion);
    this.form.markAsDirty();
  }

  // ---------- Cuánto cuesta el envío ----------

  private reglas(): ReglasDeEnvio {
    const datos = this.form.getRawValue();
    const opcional = (texto: string) => (texto.trim() ? numero(texto) : null);
    return {
      costoBase: numero(datos.costoBase),
      costoPorKm: numero(datos.costoPorKm),
      radioKm: opcional(datos.radioKm),
      gratisDesde: opcional(datos.gratisDesde),
      pedidoMinimo: numero(datos.pedidoMinimo),
    };
  }

  /** La cuenta con lo que está escrito, aunque no se haya guardado; null si algo no sirve */
  protected ejemplo() {
    if (REGLAS.some((campo) => this.problema(campo))) return null;
    const reglas = this.reglas();
    // Los números del diseño, si estas reglas aceptan un pedido así
    const compra = Math.max(16.41, reglas.pedidoMinimo);
    const km = Math.min(1.8, reglas.radioKm ?? 1.8);
    return { ...reglas, compra, km, envio: costoDeEnvio(reglas, compra, km) };
  }

  protected readonly decimal = decimal;

  // ---------- Revisar y guardar ----------

  /** Qué está mal en un campo; vacío si sirve */
  protected problema(campo: (typeof CAMPOS)[number]): string {
    const texto = this.form.getRawValue()[campo].trim();
    switch (campo) {
      case 'nombre':
        if (!texto) return 'Escribe el nombre.';
        return this.otras().some(({ nombre }) => normalizar(nombre) === normalizar(texto))
          ? 'Ya hay una sucursal con ese nombre.'
          : '';
      case 'direccion':
        return texto ? '' : 'Escribe la dirección.';
      case 'ciudad':
        return texto ? '' : 'Escribe la ciudad.';
      case 'telefono':
      case 'whatsapp':
        return !texto || /^\+?[\d\s()-]{7,20}$/.test(texto) ? '' : 'Revisa el número.';
      case 'horario':
        return '';
      case 'radioKm':
        return !texto || numero(texto) > 0 ? '' : 'Más de 0, o vacío si no hay límite.';
      case 'gratisDesde':
        return !texto || numero(texto) > 0 ? '' : 'Más de 0, o vacío si nunca es gratis.';
      default:
        return numero(texto) >= 0 ? '' : 'Escribe un monto. Si no se cobra, pon 0.';
    }
  }

  /** Una nueva se abre donde está la primera: si nadie movió el pin, cobraría mal los envíos */
  protected problemaUbicacion(): string {
    const { latitud, longitud } = this.form.getRawValue().ubicacion;
    return this.otras().some(
      ({ ubicacion }) => ubicacion.latitud === latitud && ubicacion.longitud === longitud,
    )
      ? 'Ahí ya hay otra sucursal. Arrastra el pin hasta donde queda esta.'
      : '';
  }

  private otras(): Sucursal[] {
    return this.servicio.sucursales().filter(({ id }) => id !== this.idElegida());
  }

  protected guardar(): void {
    if (CAMPOS.some((campo) => this.problema(campo)) || this.problemaUbicacion()) {
      this.intentado.set(true);
      this.enfocar('[aria-invalid="true"], .sin-ubicar .pin');
      return;
    }
    const datos = this.form.getRawValue();
    const sucursal: Sucursal = {
      id: this.idElegida() ?? crypto.randomUUID(),
      matriz: this.elegida()?.matriz ?? false,
      nombre: datos.nombre.trim(),
      direccion: datos.direccion.trim(),
      ciudad: datos.ciudad.trim(),
      telefono: datos.telefono.trim(),
      whatsapp: datos.whatsapp.trim(),
      horario: datos.horario.trim(),
      ubicacion: datos.ubicacion,
      recibePedidos: datos.recibePedidos,
      ...this.reglas(),
    };
    // BACKEND: esperar la respuesta; si falla, no tocar lo escrito
    this.servicio.guardar(sucursal);
    this.cargar(sucursal.id);
    this.aviso.set(`«${sucursal.nombre}» se guardó.`);
  }

  // Cuando la pantalla ya cambió: antes el campo podría no estar marcado
  private enfocar(selector: string): void {
    afterNextRender(() => this.elemento.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }
}
