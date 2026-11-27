import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useTituloPagina } from '@/hooks/useTituloPagina';
import { clasesBoton } from '@/components/ui/Boton';

export default function NoEncontradaPage() {
  useTituloPagina('Página no encontrada');
  return (
    <div className="contenedor flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-lienzo-2 text-oro">
        <Compass className="size-8" />
      </span>
      <p className="mt-6 text-sm font-semibold uppercase tracking-[0.2em] text-oro-oscuro">Error 404</p>
      <h1 className="mt-2 text-4xl font-semibold">Esta página no existe</h1>
      <p className="mt-3 max-w-md text-stone-500">Es posible que el enlace esté incompleto o que la página se haya movido.</p>
      <div className="mt-8 flex gap-3">
        <Link to="/" className={clasesBoton('primario')}>Ir al inicio</Link>
        <Link to="/catalogo" className={clasesBoton('secundario')}>Ver catálogo</Link>
      </div>
    </div>
  );
}
