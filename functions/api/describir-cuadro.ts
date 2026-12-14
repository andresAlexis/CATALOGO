/**
 * Endpoint seguro de IA (Cloudflare Pages Function + servidor local Vite):
 * POST /api/describir-cuadro
 *
 * - Verifica que quien llama tenga sesión válida de administrador en Supabase (`es_administrador()`).
 * - Usa `GEMINI_API_KEY` exclusivamente del lado del servidor (jamás expuesta al navegador).
 * - Analiza 1 o 2 fotografías del cuadro con Google Gemini Vision (`gemini-2.5-flash`)
 *   y devuelve un título comercial limpio (sin «Cuadro 2D/3D» ni nombres propios de clientes)
 *   y una descripción atractiva en español.
 */

export interface EnvIA {
  GEMINI_API_KEY?: string;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
}

interface ImagenEntrada {
  mimeType: string;
  base64: string;
}

interface CuerpoSolicitudIA {
  imagenes?: ImagenEntrada[];
  categoria?: string;
  tituloActual?: string;
}

const FALLBACK_SUPABASE_URL = 'https://fvxttqoftltmhfpzyfmw.supabase.co';
const FALLBACK_ANON_KEY = 'sb_publishable_yM31LKmXtoPyliH4jVR9jw_V6Jx7vgF';
const MODELOS_GEMINI = [
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-flash-latest',
  'gemini-2.5-flash',
];
const TIPOS_PERMITIDOS = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BASE64_CHARS = 4_500_000; // ~3.3 MB máx total

function respuestaJson(datos: unknown, status = 200): Response {
  return new Response(JSON.stringify(datos), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
      'Cache-Control': 'no-store',
    },
  });
}

async function verificarAdministrador(request: Request, env: EnvIA): Promise<boolean> {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return false;

  const sbUrl = (env.VITE_SUPABASE_URL || FALLBACK_SUPABASE_URL).replace(/\/+$/, '');
  const sbKey = env.VITE_SUPABASE_ANON_KEY || FALLBACK_ANON_KEY;

  try {
    const res = await fetch(`${sbUrl}/rest/v1/rpc/es_administrador`, {
      method: 'POST',
      headers: {
        apikey: sbKey,
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    if (!res.ok) return false;
    const esAdmin = await res.json();
    return esAdmin === true;
  } catch {
    return false;
  }
}

function construirPrompt(categoria: string, tituloActual: string): string {
  const es3D = categoria.toLowerCase().includes('3d');
  const lineaTipo = es3D
    ? 'Es un cuadro decorativo 3D en relieve por capas con caja profunda e iluminación LED.'
    : 'Es un cuadro decorativo 2D plano enmarcado con vidrio frontal.';

  return [
    'Eres redactor comercial experto para "AVG Detalles" (tienda de cuadros decorativos y regalos personalizados en Bolivia).',
    'Observa con atención la(s) fotografía(s) del producto y genera un JSON con exactamente dos campos de texto: "titulo" y "resumen".',
    '',
    `Contexto de categoría: ${categoria || 'Cuadros decorativos'}. ${lineaTipo}`,
    tituloActual ? `Referencia o título escrito por el administrador: "${tituloActual}".` : '',
    '',
    'REGLAS OBLIGATORIAS PARA "titulo":',
    '1. NUNCA empieces ni incluyas las palabras "Cuadro", "Cuadro 3D", "Cuadro 2D", "Cuadrito" ni "Póster" (la web ya muestra la categoría arriba).',
    '2. Inicia directo con la temática, ocasión, personaje, profesión, equipo o estilo (ejemplos ideales: "Temática Marvel Spider-Man", "Profesión Derecho & Abogacía", "Graduación & Promoción — Edición Dorada", "Día del Minero con Nombre en Fotos", "Temática Club Bolívar con Luz LED Celeste", "Aniversario con Calendario y Canción QR").',
    '3. MUY IMPORTANTE: Si dentro del cuadro aparece el nombre propio de un cliente real (como "Juan", "Beymar", "Luis Carlos", "Massiel", "Aryan", "Jamil", etc.), NO pongas ese nombre propio en el título ni en la descripción porque es un ejemplo personalizable. Sí conserva nombres de personajes famosos, artistas, clubes o franquicias (como Messi, CR7, Spider-Man, Los Simpson, Hot Wheels, Real Madrid, Club Bolívar, Ferxxo, Netflix).',
    '4. Máximo 60 caracteres, atractivo y con mayúsculas iniciales elegantes.',
    '',
    'REGLAS OBLIGATORIAS PARA "resumen":',
    '1. Redacta UN párrafo comercial cálido, claro y persuasivo en español neutro/boliviano (entre 170 y 290 caracteres, 2 a 3 oraciones).',
    '2. Describe fielmente lo que se aprecia en el diseño (temática, detalles decorativos, disposición de fotos o dedicatoria, color del marco, y si es 3D menciona el relieve y el tono de su iluminación LED si se observa).',
    '3. No pongas viñetas ni medidas técnicas (el sistema agregará debajo la ficha técnica de MDF y vidrio automáticamente).',
    '4. No menciones precios.',
  ]
    .filter(Boolean)
    .join('\n');
}

function limpiarTituloSugerido(crudo: string): string {
  const sinPrefijo = crudo
    .trim()
    .replace(/^(?:cuadritos?|cuadros?|p[oó]ster)\s*(?:3d|2d)?\s*(?:de\s+|tem[aá]tico\s+de\s+)?/i, '')
    .trim();
  const base = sinPrefijo.length >= 3 ? sinPrefijo : crudo.trim();
  return base.charAt(0).toUpperCase() + base.slice(1);
}

export async function onRequestPost(context: {
  request: Request;
  env: EnvIA;
}): Promise<Response> {
  const { request, env } = context;

  const apiKey = (env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return respuestaJson(
      {
        codigo: 'FALTA_API_KEY',
        error:
          'Falta configurar tu clave gratuita GEMINI_API_KEY en el archivo .env (o en Cloudflare Pages).',
      },
      503,
    );
  }

  const autorizado = await verificarAdministrador(request, env);
  if (!autorizado) {
    return respuestaJson(
      { error: 'No autorizado. Inicia sesión nuevamente como administrador.' },
      403,
    );
  }

  let cuerpo: CuerpoSolicitudIA;
  try {
    cuerpo = (await request.json()) as CuerpoSolicitudIA;
  } catch {
    return respuestaJson({ error: 'Solicitud inválida.' }, 400);
  }

  const imagenes = Array.isArray(cuerpo.imagenes) ? cuerpo.imagenes.slice(0, 2) : [];
  if (imagenes.length === 0) {
    return respuestaJson(
      { error: 'Primero selecciona al menos una fotografía del cuadro para analizarla.' },
      400,
    );
  }

  let totalChars = 0;
  for (const img of imagenes) {
    if (!img?.base64 || !TIPOS_PERMITIDOS.has(img.mimeType)) {
      return respuestaJson({ error: 'Formato de imagen no compatible para el análisis.' }, 400);
    }
    totalChars += img.base64.length;
  }
  if (totalChars > MAX_BASE64_CHARS) {
    return respuestaJson({ error: 'La imagen enviada es demasiado pesada para analizar.' }, 413);
  }

  const prompt = construirPrompt(
    String(cuerpo.categoria ?? '').slice(0, 80),
    String(cuerpo.tituloActual ?? '').slice(0, 140),
  );

  // Si la clave empieza con "gsk_", usa Groq Vision gratuito (Llama 4 Scout / Maverick) automáticamente
  if (apiKey.startsWith('gsk_')) {
    const modelosGroq = [
      'meta-llama/llama-4-scout-17b-16e-instruct',
      'meta-llama/llama-4-maverick-17b-128e-instruct',
    ];
    let errorGroq = 'No se pudo conectar con Groq Vision.';
    for (const modelo of modelosGroq) {
      try {
        const contentGroq: Record<string, unknown>[] = [
          { type: 'text', text: prompt },
          ...imagenes.map((img) => ({
            type: 'image_url',
            image_url: { url: `data:${img.mimeType};base64,${img.base64}` },
          })),
        ];
        const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: modelo,
            temperature: 0.35,
            max_tokens: 600,
            response_format: { type: 'json_object' },
            messages: [{ role: 'user', content: contentGroq }],
          }),
        });

        if (!groqRes.ok) {
          const errJson = (await groqRes.json().catch(() => null)) as {
            error?: { message?: string };
          } | null;
          errorGroq = errJson?.error?.message || `HTTP ${groqRes.status}`;
          continue;
        }

        const data = (await groqRes.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const texto = data.choices?.[0]?.message?.content?.trim() ?? '';
        if (!texto) continue;

        const jsonLimpio = texto.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
        const parsed = JSON.parse(jsonLimpio) as { titulo?: string; resumen?: string };
        const titulo = limpiarTituloSugerido(String(parsed.titulo ?? ''));
        const resumen = String(parsed.resumen ?? '').trim();
        if (titulo || resumen) {
          return respuestaJson({ titulo, resumen, modelo });
        }
      } catch (err) {
        errorGroq = (err as Error).message || 'Error al procesar respuesta de IA.';
      }
    }
    return respuestaJson({ error: `No se pudo generar con IA: ${errorGroq}` }, 502);
  }

  const parts: Record<string, unknown>[] = imagenes.map((img) => ({
    inlineData: {
      mimeType: img.mimeType,
      data: img.base64,
    },
  }));
  parts.push({ text: prompt });

  let ultimoError = 'No se pudo conectar con Google Gemini.';

  // Prueba siempre primero el endpoint oficial de Google AI Studio (generativelanguage), compatible con AIza... y AQ....
  const rutasBase = ['generativelanguage', 'aiplatform'];

  for (const ruta of rutasBase) {
    for (const modelo of MODELOS_GEMINI) {
      try {
        const url =
          ruta === 'aiplatform'
            ? `https://aiplatform.googleapis.com/v1/publishers/google/models/${modelo}:generateContent?key=${encodeURIComponent(apiKey)}`
            : `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`;

        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (ruta === 'generativelanguage') {
          headers['x-goog-api-key'] = apiKey;
        }

        const geminiRes = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            contents: [{ role: 'user', parts }],
            generationConfig: {
              temperature: 0.4,
              maxOutputTokens: 2048,
              responseMimeType: 'application/json',
            },
          }),
        });

        if (!geminiRes.ok) {
          const errJson = (await geminiRes.json().catch(() => null)) as {
            error?: { message?: string; status?: string };
          } | null;
          const detalle = errJson?.error?.message || `HTTP ${geminiRes.status}`;
          ultimoError = detalle;
          // Si este endpoint rechazó el tipo de clave (400/401/403), probamos la otra ruta de Google
          if (geminiRes.status === 400 || geminiRes.status === 401 || geminiRes.status === 403) {
            break;
          }
          if (geminiRes.status === 429 || geminiRes.status === 503 || geminiRes.status === 404) {
            continue;
          }
          break;
        }

        const data = (await geminiRes.json()) as {
          candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
        };
        const textoCrudo =
          data.candidates?.[0]?.content?.parts
            ?.filter((p) => !p.thought)
            .map((p) => p.text ?? '')
            .join('')
            .trim() ?? '';

        if (!textoCrudo) {
          ultimoError = 'La IA no devolvió texto para esta imagen.';
          continue;
        }

        const jsonLimpio = textoCrudo.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
        const parsed = JSON.parse(jsonLimpio) as { titulo?: string; resumen?: string };

        const titulo = limpiarTituloSugerido(String(parsed.titulo ?? ''));
        const resumen = String(parsed.resumen ?? '').trim();

        if (!titulo && !resumen) {
          ultimoError = 'La respuesta de la IA llegó vacía.';
          continue;
        }

        return respuestaJson({ titulo, resumen, modelo });
      } catch (err) {
        ultimoError = (err as Error).message || 'Error al procesar la respuesta de Gemini.';
      }
    }
  }

  return respuestaJson(
    { error: `No se pudo generar con IA en este momento: ${ultimoError}` },
    502,
  );
}
