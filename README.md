# Sistema Web Comercial — Cuadros 2D, 3D y Personalizados

Plataforma web comercial desarrollada con **React 19 + Vite 8 + TypeScript + Tailwind CSS 4 + Supabase**, compuesta por un **catálogo público** conectado a WhatsApp y un **panel administrativo privado** protegido mediante Supabase Auth, Row Level Security (RLS) y funciones RPC `SECURITY DEFINER`.

---

## 1. Arquitectura y estructura del proyecto

```text
CATALOGO/
├── docs/
│   └── propuesta-tabla-configuracion.sql   # Propuesta SQL opcional (requiere autorización)
├── public/
│   ├── _headers                            # Cabeceras de seguridad y caché (Cloudflare Pages)
│   ├── _redirects                          # Soporte SPA para recarga de rutas en Cloudflare Pages
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── admin/                          # RutaAdmin, KPIs, paginación, interruptores
│   │   ├── public/                         # Encabezado, PiePagina, tarjetas de producto y categoría
│   │   └── ui/                             # Botón, Modal, SelectorImagen, Estados, ErrorBoundary
│   ├── contexts/                           # AuthContext, CatalogoContext, ConfigContext, ToastContext
│   ├── hooks/                              # useAsync, useConsultaProducto, useTituloPagina
│   ├── layouts/                            # PublicLayout y AdminLayout
│   ├── lib/                                # Cliente Supabase centralizado y configuración base
│   ├── pages/
│   │   ├── admin/                          # Login, Dashboard, Productos, Categorías, Consultas, Solicitudes, Estadísticas, Configuración
│   │   └── public/                         # Inicio, Catálogo, Detalle de producto, Personalizados, Contacto, 404
│   ├── services/                           # Servicios desacoplados (productos, categorias, consultas, solicitudes, storage, auth, configuracion)
│   ├── styles/                             # Tema visual Tailwind CSS v4
│   ├── types/                              # Contratos TypeScript alineados con PostgreSQL
│   └── utils/                              # Precios en Bs., enlaces WhatsApp, validación binaria/optimización WEBP, errores
├── .env.example                            # Plantilla segura sin credenciales secretas
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 2. Requisitos y ejecución local

1. **Node.js 20+** y **npm 10+**.
2. Instalar dependencias:
   ```bash
   npm install
   ```
3. Configurar variables de entorno copiando `.env.example` a `.env`:
   ```env
   VITE_SUPABASE_URL=https://fvxttqoftltmhfpzyfmw.supabase.co
   VITE_SUPABASE_ANON_KEY=sb_publishable_...
   VITE_WHATSAPP_NUMERO=591XXXXXXXX
   VITE_NOMBRE_COMERCIAL=Tu Nombre Comercial
   ```
   > **Seguridad:** utilice únicamente la clave `sb_publishable_` (pública). **Jamás** coloque claves `sb_secret_` en el frontend ni suba `.env` a GitHub.
4. Servidor de desarrollo:
   ```bash
   npm run dev
   ```
5. Verificación de tipos y compilación de producción:
   ```bash
   npm run build
   ```

---

## 3. Infraestructura Supabase respetada

- **Tablas utilizadas sin alteraciones:** `categorias`, `productos`, `solicitudes_personalizadas`, `consultas`, `administradores`.
- **Funciones RPC utilizadas:**
  - `es_administrador()` — verificación real del perfil administrativo.
  - `registrar_consulta_producto(p_id_producto)` — registro público de consultas sobre productos activos.
  - `registrar_solicitud_personalizada(...)` — registro público de solicitudes personalizadas.
- **Storage:**
  - `productos` (público, máx. 5 MB, JPEG/PNG/WEBP): imágenes de productos y categorías. Reemplazo seguro que elimina la imagen anterior solo tras actualizar el registro.
  - `referencias-personalizadas` (privado, máx. 5 MB, JPEG/PNG/WEBP): subida en `solicitudes/<uuid>.<ext>` y lectura exclusiva en el panel mediante URLs firmadas temporales.

---

## 4. Publicación en GitHub

El archivo `.gitignore` ya protege `.env`, `node_modules/` y `dist/`.

```bash
git add .
git status   # Verifique que .env NO aparezca listado
git commit -m "feat: sistema web comercial de cuadros 2D, 3D y personalizados"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
git push -u origin main
```

---

## 5. Despliegue en Cloudflare Pages (Plan Gratuito — Bs. 0)

1. Ingrese a **Cloudflare Dashboard → Compute (Workers & Pages) → Create → Pages → Connect to Git**.
2. Seleccione su repositorio de GitHub.
3. Configure los parámetros de compilación (**Build settings**):
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Root directory:** `/`
4. En **Environment variables** (tanto para *Production* como *Preview*), agregue:
   - `NODE_VERSION` = `22`
   - `VITE_SUPABASE_URL` = `https://fvxttqoftltmhfpzyfmw.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = *(su Publishable Key `sb_publishable_...`)*
   - `VITE_WHATSAPP_NUMERO` = *(número comercial con código de país sin `+`, ej. `59170000000`)*
   - *(Opcionales)* `VITE_NOMBRE_COMERCIAL`, `VITE_CONTACTO_EMAIL`, `VITE_CONTACTO_TELEFONO`, `VITE_UBICACION`, `VITE_HORARIO`, `VITE_MAPA_URL`.
5. Haga clic en **Save and Deploy**.
6. Cloudflare Pages publicará el sistema en su subdominio gratuito `*.pages.dev` con certificado SSL automático. Los archivos `public/_redirects` y `public/_headers` incluidos en `dist/` garantizan que cualquier recarga directa en `/catalogo`, `/personalizados`, `/admin` o `/admin/login` funcione sin errores 404.
