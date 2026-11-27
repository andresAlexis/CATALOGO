interface Props {
  nombre: string;
  invertir?: boolean;
  className?: string;
}

/** Logotipo oficial de AVG Detalles con transparencia real para fondos claros y oscuros. */
export function LogoMarca({ nombre, invertir = false, className = 'h-10 sm:h-12' }: Props) {
  return (
    <img
      src="/logo-avg.png"
      alt={nombre}
      decoding="async"
      className={`w-auto object-contain select-none ${invertir ? 'brightness-0 invert' : ''} ${className}`}
    />
  );
}
