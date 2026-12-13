/**
 * Cloudflare Pages Function (plan gratuito — Bs. 0) para /producto/:id
 * Inyecta dinámicamente las etiquetas Open Graph (og:image, og:title, og:description)
 * del cuadro seleccionado para que WhatsApp muestre la miniatura de la foto en el chat.
 */

interface Env {
  ASSETS: { fetch: (req: Request | URL | string) => Promise<Response> };
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  VITE_NOMBRE_COMERCIAL?: string;
}

interface ProductoRow {
  id_producto: number;
  id_categoria: number;
  nombre: string;
  descripcion: string | null;
  imagen_url: string | null;
  precio_especial: number | null;
}

interface CategoriaRow {
  id_categoria: number;
  nombre: string;
  precio_base: number;
}

const FALLBACK_SUPABASE_URL = 'https://fvxttqoftltmhfpzyfmw.supabase.co';
const FALLBACK_ANON_KEY = 'sb_publishable_yM31LKmXtoPyliH4jVR9jw_V6Jx7vgF';

function escaparHtml(texto: string): string {
  return texto
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function onRequestGet(context: {
  request: Request;
  env: Env;
  params: { id?: string };
}): Promise<Response> {
  const { request, env, params } = context;
  const urlActual = new URL(request.url);
  const baseHtmlRes = await env.ASSETS.fetch(new URL('/index.html', urlActual.origin));

  const idNum = Number(params.id);
  if (!Number.isInteger(idNum) || idNum <= 0) {
    return baseHtmlRes;
  }

  const sbUrl = (env.VITE_SUPABASE_URL || FALLBACK_SUPABASE_URL).replace(/\/+$/, '');
  const sbKey = env.VITE_SUPABASE_ANON_KEY || FALLBACK_ANON_KEY;
  const marca = env.VITE_NOMBRE_COMERCIAL || 'AVG Detalles';

  try {
    const headers = { apikey: sbKey, Authorization: `Bearer ${sbKey}` };
    const prodRes = await fetch(
      `${sbUrl}/rest/v1/productos?id_producto=eq.${idNum}&estado=eq.true&select=id_producto,id_categoria,nombre,descripcion,imagen_url,precio_especial&limit=1`,
      { headers },
    );
    if (!prodRes.ok) return baseHtmlRes;
    const productos = (await prodRes.json()) as ProductoRow[];
    const prod = productos[0];
    if (!prod) return baseHtmlRes;

    let precioFinal = prod.precio_especial;
    let nombreCat = '';
    const catRes = await fetch(
      `${sbUrl}/rest/v1/categorias?id_categoria=eq.${prod.id_categoria}&estado=eq.true&select=id_categoria,nombre,precio_base&limit=1`,
      { headers },
    );
    if (catRes.ok) {
      const cats = (await catRes.json()) as CategoriaRow[];
      if (cats[0]) {
        nombreCat = cats[0].nombre;
        if (precioFinal === null || precioFinal === undefined) {
          precioFinal = cats[0].precio_base;
        }
      }
    }

    const textoPrecio = precioFinal && Number(precioFinal) > 0 ? `Bs. ${Number(precioFinal)}` : 'A cotizar';
    const nombreLimpio = prod.nombre.trim().replace(/^cuadros?\s+(?:3d|2d)\s+(?:de\s+)?/i, '').trim() || prod.nombre;
    const tituloOg = escaparHtml(`${nombreLimpio} (${textoPrecio}) | ${marca}`);
    const descOg = escaparHtml(
      prod.descripcion?.trim() ||
        `${nombreCat ? `${nombreCat} · ` : ''}Código #${prod.id_producto} · Consulta directa por WhatsApp.`,
    );
    const primeraImagen = (prod.imagen_url || '')
      .split(/\r?\n/)
      .map((u) => u.trim())
      .find(Boolean);
    const imagenOg = escaparHtml(primeraImagen || `${urlActual.origin}/logo-avg.png`);
    const urlCanonica = escaparHtml(urlActual.href);

    let html = await baseHtmlRes.text();
    html = html
      .replace(/<title>.*?<\/title>/i, `<title>${tituloOg}</title>`)
      .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${tituloOg}" />`)
      .replace(
        /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
        `<meta property="og:description" content="${descOg}" />`,
      )
      .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${imagenOg}" />`)
      .replace(
        '</head>',
        [
          `  <meta property="og:image:secure_url" content="${imagenOg}" />`,
          `  <meta property="og:image:width" content="800" />`,
          `  <meta property="og:image:height" content="800" />`,
          `  <meta itemprop="image" content="${imagenOg}" />`,
          `  <meta property="og:url" content="${urlCanonica}" />`,
          `  <meta name="twitter:card" content="summary_large_image" />`,
          `</head>`,
        ].join('\n'),
      );

    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=UTF-8',
        'Cache-Control': 'public, max-age=60',
      },
    });
  } catch {
    return baseHtmlRes;
  }
}
