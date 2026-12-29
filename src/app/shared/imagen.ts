// BACKEND: aquí se revisa para avisar rápido; el backend debe revisar la foto otra vez
const FORMATOS = ['image/jpeg', 'image/png'];

/** Qué tiene de malo la foto; vacío si sirve. Las medidas son las mínimas, en píxeles */
export async function revisarImagen(archivo: File, ancho: number, alto: number): Promise<string> {
  if (!FORMATOS.includes(archivo.type)) return 'debe ser JPG o PNG.';
  try {
    // Abrirla comprueba que de verdad es una imagen, no solo que se llame así
    const imagen = await createImageBitmap(archivo);
    const { width, height } = imagen;
    imagen.close();
    return width < ancho || height < alto
      ? `mide ${width} × ${height} px; el mínimo es ${ancho} × ${alto}.`
      : '';
  } catch {
    return 'no se pudo abrir. Prueba con otra foto.';
  }
}
