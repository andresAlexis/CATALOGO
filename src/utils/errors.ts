interface ErrorLike {
  message?: string;
  code?: string;
  details?: string | null;
  hint?: string | null;
  status?: number;
}

/** Traduce errores de Supabase/red a mensajes claros en español. */
export function mensajeError(error: unknown, porDefecto = 'Ocurrió un error inesperado.'): string {
  if (!error) return porDefecto;
  const e = error as ErrorLike;
  const msg = e.message ?? String(error);

  if (/Failed to fetch|NetworkError|Load failed|network/i.test(msg)) {
    return 'No se pudo conectar con el servidor. Revisa tu conexión a internet e inténtalo nuevamente.';
  }
  if (/Invalid login credentials/i.test(msg)) return 'Correo o contraseña incorrectos.';
  if (/Email not confirmed/i.test(msg)) return 'El correo aún no fue confirmado.';
  if (/rate limit|too many/i.test(msg)) return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';
  if (e.code === '42501' || /row-level security|permission denied|Unauthorized/i.test(msg)) {
    return 'No tienes permisos para realizar esta operación.';
  }
  if (e.code === '23503') {
    return 'No se puede completar porque existen registros relacionados (por ejemplo, consultas asociadas).';
  }
  if (e.code === '23505') return 'Ya existe un registro con esos datos.';
  if (e.code === '23514') return 'Algún dato no cumple las reglas de validación de la base de datos.';
  if (e.code === 'PGRST116') return 'No se encontró el registro solicitado.';
  if (/Payload too large|exceeded the maximum allowed size/i.test(msg)) {
    return 'El archivo supera el tamaño permitido (5 MB).';
  }
  if (/mime type|invalid_mime_type/i.test(msg)) return 'Tipo de archivo no permitido.';
  // Los mensajes de las funciones RPC (P0001) ya vienen en español.
  if (e.code === 'P0001' && msg) return msg;
  return msg || porDefecto;
}
