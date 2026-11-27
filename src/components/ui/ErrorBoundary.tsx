import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Boton } from '@/components/ui/Boton';

interface Estado {
  error: Error | null;
}

/** Evita pantallas en blanco ante cualquier excepción inesperada en tiempo de ejecución. */
export class ErrorBoundary extends Component<{ children: ReactNode }, Estado> {
  state: Estado = { error: null };

  static getDerivedStateFromError(error: Error): Estado {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Error capturado por ErrorBoundary:', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="grid min-h-dvh place-items-center bg-lienzo p-6">
          <div className="tarjeta max-w-md p-8 text-center">
            <AlertTriangle className="mx-auto size-10 text-amber-600" />
            <h1 className="mt-4 text-2xl font-semibold">Algo no salió como esperábamos</h1>
            <p className="mt-2 text-sm text-stone-500">
              Recarga la página para continuar navegando con normalidad.
            </p>
            <Boton className="mt-6" onClick={() => window.location.reload()}>
              Recargar página
            </Boton>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
