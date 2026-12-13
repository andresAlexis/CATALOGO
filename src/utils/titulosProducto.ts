import type { Producto } from '@/types';

/**
 * Mapa exacto de títulos anteriores -> nuevos títulos comerciales limpios
 * (sin repetir «Cuadro 3D», «Cuadro 2D», «Cuadro» ni «Cuadrito», ya que la tarjeta
 * y la sección muestran claramente la categoría).
 * Solo actúa cuando el nombre en BD coincide exactamente con la versión anterior,
 * respetando cualquier edición futura que haga el administrador.
 */
export const REEMPLAZOS_TITULOS_EXACTOS: Record<string, string> = {
  // Cuadros 2D
  'Cuadro Aniversario Iluminado — Marco Negro': 'Aniversario Iluminado — Marco Negro',
  'Cuadro Coleccionable CR7 — 6 Mundiales': 'Coleccionable CR7 — 6 Mundiales',
  'Cuadro Aniversario con Calendario — Marco Blanco': 'Aniversario con Calendario — Marco Blanco',
  'Póster Musical Álbum Favorito — Estilo Spotify': 'Álbum Musical Favorito — Estilo Spotify',
  'Cuadro Nombre Temático Hot Wheels — Carreras': 'Temática Hot Wheels — Nombre y Carreras',
  'Cuadro Aniversario con Luz Cálida — Marco Blanco': 'Aniversario con Luz Cálida — Marco Blanco',
  'Cuadro Nombre Personalizado Estilo Urbano — Ferxxo': 'Temática Urbana Ferxxo — Nombre Personalizado',
  'Póster Musical «Cosa Nuestra» — Rauw Alejandro': 'Especial Musical «Cosa Nuestra» — Rauw Alejandro',
  'Cuadro Nombre Hot Wheels con Dedicatoria Especial': 'Temática Hot Wheels con Nombre y Dedicatoria',
  'Cuadro Nombre Temático Marvel Spider-Man': 'Temática Marvel Spider-Man',
  'Cuadro CR7 «The Last Dance» — Colección Mundialista': 'CR7 «The Last Dance» — Colección Mundialista',
  'CUADRO DE NETFLIX': 'Temática Estilo Netflix',
  'CUADRITO PARA TU MEJOR AMIGA': 'Especial para Tu Mejor Amiga',
  'CUADRO DE NETFLIX 2..': 'Temática Estilo Netflix — Edición Especial',
  'CUADRO PERSONALIZADO DE AMOR 2D ❤️': 'Especial Romántico de Amor ❤️',

  // Cuadros 3D
  'Cuadro 3D Hot Wheels con Auto a Escala y Foto Polaroid': 'Temática Hot Wheels con Auto a Escala y Foto',
  'Cuadro 3D Club Bolívar con Luz LED Celeste y Relieve': 'Temática Club Bolívar con Luz LED Celeste',
  'Cuadro 3D Real Madrid & CR7 con Escudo y Foto en Corazón': 'Real Madrid & CR7 con Escudo y Foto',
  'Cuadro 3D Lionel Messi — Trayectoria e Iluminación Cálida': 'Lionel Messi — Trayectoria Histórica',
  'Cuadro 3D Real Madrid Edición «SIUUUU» Iluminado': 'Real Madrid — Edición «SIUUUU»',
  'Cuadro 3D Cumpleaños con Mascotas y Capas en Relieve': 'Especial Cumpleaños con Mascotas',
  'Cuadro 3D Vitrina con Figura Coleccionable Messi #10': 'Vitrina con Figura Coleccionable Messi #10',
  'Cuadro 3D Club Bolívar Edición Nocturna — Marco Negro': 'Club Bolívar — Edición Nocturna',
  'Cuadro 3D Pista Hot Wheels «La Ruta a Tu Cumpleaños»': 'Pista Hot Wheels «La Ruta a Tu Cumpleaños»',
  'Cuadro 3D Hot Wheels Corazón de Humo con Luz Roja': 'Hot Wheels — Corazón Iluminado en Rojo',
  'Cuadro 3D Temático Los Simpson con Luz Integrada': 'Temática Los Simpson',
  'Cuadro 3D Feliz Aniversario con Nombre en Relieve y LED': 'Feliz Aniversario con Nombre Iluminado',
  'Cuadro 3D Romántico «Te Amo Mucho» Estilo Ilustrado': 'Especial Romántico «Te Amo Mucho»',
  'Cuadro 3D CR7 «Una Leyenda» — 6 Mundiales en Relieve': 'CR7 «Una Leyenda» — 6 Mundiales',
  'Cuadro 3D CR7 con Luz LED Azul y Relieve Deportivo': 'Temática CR7 con Luz LED Azul',
  'Cuadro 3D Profesión Derecho & Abogacía Iluminado': 'Profesión Derecho & Abogacía',
  'Cuadro 3D Neymar Jr. Edición Santos FC — Marco Blanco': 'Neymar Jr. — Edición Santos FC',
  'Cuadro 3D CR7 Motivacional con Luz Cálida — Marco Negro': 'CR7 Motivacional — Marco Negro',
  'Dia del minero': 'Homenaje Día del Minero',
  'CUADRO  DE GRADUACION': 'Especial de Graduación',
  'Cuadro 3D Día del Minero con Letras de Fotos': 'Día del Minero con Nombre en Fotos',
  'Cuadro 3D Graduación & Promoción Elegante Dorado': 'Graduación & Promoción — Edición Dorada',
  'Cuadro 3D Mi Graduación Vertical con Luz Cálida': 'Mi Graduación — Edición Vertical',
  'Cuadro 3D Día del Minero Estilo Chibi Iluminado': 'Día del Minero — Estilo Chibi',
  'Cuadro 3D Promoción Infantil «Mis Primeras Etapas»': 'Promoción Infantil «Mis Primeras Etapas»',
  'CUADRITO NAVIDEÑO': 'Especial Navideño Iluminado',
  'CUADRO NAVIDEÑO': 'Temática Navideña',
  'CUADRITO DE GRADUACION DE INGENERIA': 'Graduación de Ingeniería',
};

/** Devuelve el nuevo título limpio si coincide con el catálogo anterior, o limpia prefijos «Cuadro 2D/3D». */
export function obtenerTituloLimpio(nombre: string): string {
  const limpio = nombre.trim();
  if (REEMPLAZOS_TITULOS_EXACTOS[limpio]) {
    return REEMPLAZOS_TITULOS_EXACTOS[limpio];
  }
  const sinPrefijo = limpio.replace(/^cuadros?\s+(?:3d|2d)\s+(?:de\s+)?/i, '').trim();
  if (sinPrefijo.length >= 3 && sinPrefijo !== limpio) {
    return sinPrefijo.charAt(0).toUpperCase() + sinPrefijo.slice(1);
  }
  return limpio;
}

export function aplicarTituloLimpioProducto<T extends Producto>(producto: T): T {
  const nuevo = obtenerTituloLimpio(producto.nombre);
  if (nuevo === producto.nombre) return producto;
  return { ...producto, nombre: nuevo };
}
