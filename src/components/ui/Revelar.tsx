import { useEffect, useRef, useState, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  retraso?: number;
  className?: string;
}

/** Revela suavemente su contenido cuando entra en el campo visual al deslizar. */
export function Revelar({ children, retraso = 0, className = '' }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(
    () => typeof window !== 'undefined' && !('IntersectionObserver' in window),
  );

  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    const obs = new IntersectionObserver(
      (entradas) => {
        if (entradas[0]?.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -30px 0px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [visible]);

  return (
    <div
      ref={ref}
      style={retraso ? { transitionDelay: `${retraso}ms` } : undefined}
      className={`revelar-base ${visible ? 'revelar-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}
