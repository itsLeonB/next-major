import { useMotion } from '../lib/motion';
import { useEffect, useState } from 'react';
import { Icon } from './icon';
import { Button } from './ui/button';

export function BackToTop({
  focusTarget,
  className,
}: {
  focusTarget?: React.RefObject<HTMLElement | null>;
  className: string;
}) {
  const motion = useMotion();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY >= 360);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  if (!scrolled) return null;
  return (
    <Button
      variant="outline"
      size="icon"
      aria-label={'Back to top'}
      onClick={() => {
        window.scrollTo({
          top: 0,
          behavior:
            motion === 'off' || matchMedia('(prefers-reduced-motion:reduce)').matches
              ? 'instant'
              : 'smooth',
        });
        (focusTarget?.current ?? document.getElementById('main'))?.focus({ preventScroll: true });
      }}
      className={`fixed rounded-full [@media(width<=760px)]:bottom-[calc(102px+env(safe-area-inset-bottom,0px))] ${className}`}
    >
      <Icon name="up" />
    </Button>
  );
}
