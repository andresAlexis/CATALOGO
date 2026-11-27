import { Link } from 'react-router-dom';
import { ArrowDown, Award, Frame, Heart, LayoutGrid, Layers, ShieldCheck } from 'lucide-react';
import { useCatalogo } from '@/contexts/CatalogoContext';
import { useConfig } from '@/contexts/ConfigContext';
import { useAsync } from '@/hooks/useAsync';
import { useConsultaProducto } from '@/hooks/useConsultaProducto';
import { useTituloPagina } from '@/hooks/useTituloPagina';
import { listarDestacados } from '@/services/productos';
import { conPrecio } from '@/utils/price';
import { clasesBoton } from '@/components/ui/Boton';
import { EstadoError, EstadoVacio, Esqueleto } from '@/components/ui/Estados';
import { Revelar } from '@/components/ui/Revelar';
import { TarjetaCategoria } from '@/components/public/TarjetaCategoria';
import { TarjetaMasVendido } from '@/components/public/TarjetaMasVendido';
import { EsqueletoProducto } from '@/components/public/TarjetaProducto';
import { TituloSeccion } from '@/components/public/TituloSeccion';

export default function InicioPage() {
  useTituloPagina();
  const { config } = useConfig();
  const { categorias, cargando: cargandoCat, error: errorCat, recargar: recargarCat } = useCatalogo();
  const destacadosQ = useAsync(() => listarDestacados(), []);
  const { consultar, enviandoId } = useConsultaProducto();

  const idsActivas = new Set(categorias.map((c) => c.id_categoria));
  const masVendidos = conPrecio(destacadosQ.datos ?? [], categorias).filter((p) => idsActivas.has(p.id_categoria));

  return (
    <>
      {/* PORTADA CON ATMÓSFERA EDITORIAL Y MICRO-ANIMACIONES */}
      <section className="patron-galeria relative overflow-hidden border-b border-stone-200/60">
        <div className="pointer-events-none absolute -right-28 -top-28 size-80 animate-flotar rounded-full bg-oro-claro/55 blur-3xl sm:size-[30rem]" />
        <div
          className="pointer-events-none absolute -bottom-28 -left-24 size-72 animate-flotar rounded-full bg-amber-200/30 blur-3xl sm:size-[24rem]"
          style={{ animationDelay: '-3.5s' }}
        />

        <div className="contenedor relative py-10 sm:py-16 lg:py-22">
          <div className="max-w-2xl">
            <div
              className="mb-3.5 inline-flex animate-aparecer items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-oro-oscuro sm:mb-4 sm:text-xs"
              style={{ animationDelay: '40ms' }}
            >
              <span className="h-[1.5px] w-7 rounded-full bg-oro" aria-hidden="true" />
              Arte decorativo & regalos
            </div>

            <h1
              className="animate-aparecer text-3xl font-semibold leading-[1.1] text-tinta sm:text-5xl lg:text-6xl"
              style={{ animationDelay: '110ms' }}
            >
              {config.hero_titulo}
            </h1>

            <p
              className="mt-3.5 max-w-xl animate-aparecer text-sm leading-relaxed text-stone-600 sm:mt-5 sm:text-lg"
              style={{ animationDelay: '180ms' }}
            >
              {config.hero_subtitulo}
            </p>

            <div
              className="mt-6 animate-aparecer sm:mt-8"
              style={{ animationDelay: '250ms' }}
            >
              <a
                href="#categorias"
                className={clasesBoton(
                  'primario',
                  'lg',
                  'boton-destello w-full shadow-md shadow-stone-900/15 transition duration-300 hover:-translate-y-0.5 active:scale-[0.985] sm:w-auto',
                )}
              >
                Ver tipos de cuadros <ArrowDown className="size-4 animate-rebotar-suave text-oro-claro" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* CATEGORÍAS + BOTÓN MOSTRAR TODOS */}
      <section className="contenedor scroll-mt-20 py-9 sm:py-14" id="categorias">
        <Revelar>
          <TituloSeccion
            antetitulo="Explora"
            titulo="¿Qué detalle estás buscando hoy?"
            texto="Descubre nuestros cuadros listos para lucir o crea uno totalmente tuyo."
          />
        </Revelar>

        {errorCat ? (
          <EstadoError mensaje={errorCat} onReintentar={recargarCat} />
        ) : cargandoCat ? (
          <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Esqueleto key={i} className="h-28 rounded-2xl sm:aspect-[5/6] sm:h-auto sm:rounded-3xl" />
            ))}
          </div>
        ) : categorias.length === 0 ? (
          <EstadoVacio titulo="Aún no hay categorías disponibles" />
        ) : (
          <>
            <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
              {categorias.map((c, i) => (
                <Revelar key={c.id_categoria} retraso={i * 70}>
                  <TarjetaCategoria categoria={c} indice={i} />
                </Revelar>
              ))}
            </div>

            <Revelar retraso={180} className="mt-6 flex justify-center sm:mt-8">
              <Link
                to="/catalogo"
                className={clasesBoton(
                  'primario',
                  'lg',
                  'boton-destello w-full shadow-md shadow-stone-900/15 transition duration-300 hover:-translate-y-0.5 active:scale-[0.985] sm:w-auto',
                )}
              >
                <LayoutGrid className="size-4 text-oro-claro" /> Mostrar todos
              </Link>
            </Revelar>
          </>
        )}
      </section>

      {/* PILARES CON TARJETAS TÁCTILES */}
      <section className="border-y border-stone-200/80 bg-white/55">
        <div className="contenedor grid grid-cols-2 gap-3 py-7 sm:gap-4 sm:py-9 lg:grid-cols-4">
          {[
            { i: Layers, t: 'Diseños 2D y 3D', d: 'Estilos planos y con relieve' },
            { i: Frame, t: 'Marcos de madera MDF', d: 'Estructura firme y duradera' },
            { i: ShieldCheck, t: 'Con vidrio frontal', d: 'Protección y brillo duradero' },
            { i: Heart, t: 'Realizados con dedicación', d: 'Cuidando cada detalle' },
          ].map(({ i: Icono, t, d }, idx) => (
            <Revelar key={t} retraso={idx * 60}>
              <div className="group flex h-full items-center gap-3 rounded-2xl bg-white/90 p-3.5 shadow-2xs ring-1 ring-stone-200/80 transition duration-300 hover:-translate-y-0.5 hover:shadow-sm hover:ring-oro/40 sm:p-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lienzo-2 text-oro-oscuro transition duration-300 group-hover:scale-105 group-hover:bg-oro group-hover:text-white sm:size-11">
                  <Icono className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-tinta sm:text-sm">{t}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-stone-500 sm:text-xs">{d}</p>
                </div>
              </div>
            </Revelar>
          ))}
        </div>
      </section>

      {/* CUADROS MÁS VENDIDOS */}
      <section className="relative overflow-hidden bg-gradient-to-b from-lienzo-2/75 via-lienzo-2/35 to-lienzo py-10 sm:py-16">
        <div className="pointer-events-none absolute -right-24 top-8 size-72 animate-flotar rounded-full bg-oro-claro/40 blur-3xl" />
        <div className="contenedor relative">
          <Revelar className="mb-6 flex flex-col gap-2 sm:mb-10">
            <span className="boton-destello inline-flex w-fit items-center gap-1.5 rounded-full border border-oro/35 bg-white/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-oro-oscuro shadow-2xs">
              <Award className="size-3.5" /> Favoritos del público
            </span>
            <h2 className="mt-1 text-2xl font-semibold leading-snug sm:text-4xl">Cuadros más vendidos</h2>
            <p className="max-w-xl text-sm leading-relaxed text-stone-500 sm:text-base">
              Los diseños preferidos por nuestros clientes para decorar o regalar.
            </p>
          </Revelar>

          {destacadosQ.error ? (
            <EstadoError mensaje={destacadosQ.error} onReintentar={destacadosQ.recargar} />
          ) : destacadosQ.cargando || cargandoCat ? (
            <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <EsqueletoProducto key={i} />
              ))}
            </div>
          ) : masVendidos.length === 0 ? (
            <EstadoVacio
              titulo="Pronto verás aquí nuestros cuadros más vendidos"
              texto="En cuanto marques productos con la estrella de destacado en el panel administrativo, aparecerán en esta vitrina."
              icono={<Award className="size-6" />}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4">
              {masVendidos.map((p, i) => (
                <Revelar key={p.id_producto} retraso={(i % 6) * 65}>
                  <TarjetaMasVendido
                    producto={p}
                    indice={i}
                    onConsultar={consultar}
                    consultando={enviandoId === p.id_producto}
                  />
                </Revelar>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
