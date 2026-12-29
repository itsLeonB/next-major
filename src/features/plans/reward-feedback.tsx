import { Alert } from '../../components/ui/alert';
import { useEffect, useState, type CSSProperties } from 'react';
import { Icon } from '../../components/icon';

export function RewardFeedback({ message, gained }: { message: string; gained: number }) {
  const [visible, setVisible] = useState(true);
  const [pieces] = useState(() =>
    Array.from({ length: 18 }, (_, index) => ({
      '--left': `${40 + Math.random() * 20}%`,
      '--color': ['#df7947', '#e8bd60', '#649981', '#9cbac0'][index % 4],
      '--x': `${(Math.random() - 0.5) * 450}px`,
      '--y': `${50 + Math.random() * 260}px`,
    })),
  );
  useEffect(() => {
    const timeout = setTimeout(() => setVisible(false), 4200);
    return () => clearTimeout(timeout);
  }, []);
  if (!visible) return null;
  return (
    <>
      <Alert
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="flex items-center gap-[10px] rounded-[10px] border border-[#cbdcc6] bg-[#eaf3e7] px-3 py-[10px] text-[14px] text-[#285031]"
      >
        <Icon name={gained ? 'sparkles' : 'check'} />
        <span>
          {message}
          {gained > 0 && ` · +${gained} XP`}
        </span>
      </Alert>
      {gained > 0 &&
        pieces.map((style, index) => (
          <i
            key={index}
            aria-hidden="true"
            className="plan-confetti motion-element"
            style={style as CSSProperties}
          />
        ))}
    </>
  );
}
