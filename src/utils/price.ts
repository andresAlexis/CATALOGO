import type { Categoria, Producto, ProductoConPrecio } from '@/types';

/** Regla de negocio: precio_especial si existe; si es NULL, precio_base de la categoría. */
export function calcularPrecio(producto: Producto, categoria: Categoria | null | undefined): number {
  if (producto.precio_especial !== null && producto.precio_especial !== undefined) {
    return Number(producto.precio_especial);
  }
  return Number(categoria?.precio_base ?? 0);
}

export function conPrecio(productos: Producto[], categorias: Categoria[]): ProductoConPrecio[] {
  const mapa = new Map(categorias.map((c) => [c.id_categoria, c]));
  return productos.map((p) => {
    const categoria = mapa.get(p.id_categoria) ?? null;
    return { ...p, categoria, precio_final: calcularPrecio(p, categoria) };
  });
}
