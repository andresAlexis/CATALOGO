// Tipos que reflejan exactamente las tablas existentes en Supabase.

export interface Categoria {
  id_categoria: number;
  nombre: string;
  descripcion: string | null;
  imagen_url: string | null;
  precio_base: number;
  estado: boolean;
  fecha_creacion: string;
}

export interface Producto {
  id_producto: number;
  id_categoria: number;
  nombre: string;
  descripcion: string | null;
  imagen_url: string | null;
  precio_especial: number | null;
  destacado: boolean;
  estado: boolean;
  fecha_creacion: string;
  fecha_actualizacion: string | null;
}

export type TipoCuadro = '2D' | '3D' | 'OTRO';

export interface SolicitudPersonalizada {
  id_solicitud: number;
  tipo_cuadro: TipoCuadro;
  dimensiones: string | null;
  colores: string | null;
  texto_personalizado: string | null;
  descripcion: string | null;
  imagen_referencia_url: string | null;
  fecha_solicitud: string;
}

export type TipoConsulta = 'producto' | 'personalizado';

export interface Consulta {
  id_consulta: number;
  tipo_consulta: TipoConsulta;
  id_producto: number | null;
  id_solicitud: number | null;
  fecha_consulta: string;
}

export interface Administrador {
  id_admin: string;
  nombre: string | null;
  rol: string | null;
  estado: boolean;
  fecha_creacion: string;
}

/** Producto con su categoría y el precio final calculado. */
export interface ProductoConPrecio extends Producto {
  categoria: Categoria | null;
  precio_final: number;
}

/** Datos comerciales configurables. */
export interface ConfiguracionNegocio {
  nombre_comercial: string;
  whatsapp: string;
  email: string;
  telefono: string;
  ubicacion: string;
  horario: string;
  mapa_url: string;
  hero_titulo: string;
  hero_subtitulo: string;
  contacto_mensaje: string;
}

export interface NuevaSolicitud {
  tipo_cuadro: TipoCuadro;
  dimensiones: string;
  colores: string;
  texto_personalizado: string;
  descripcion: string;
}

export type ProductoInput = Omit<Producto, 'id_producto' | 'fecha_creacion' | 'fecha_actualizacion'>;
export type CategoriaInput = Omit<Categoria, 'id_categoria' | 'fecha_creacion'>;
