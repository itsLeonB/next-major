import { useEffect, useState } from 'react';
import {
  ToastProvider,
  ToastPortal,
  ToastViewport,
  Toast,
  ToastTitle,
  useToastManager,
} from '../../components/ui/toast';
import { Icon } from '../../components/icon';

export function DownloadFeedback({
  message,
  inDialog = false,
}: {
  message: string;
  inDialog?: boolean;
}) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 4200);
    return () => clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return inDialog ? (
    <InlineFeedback message={message} />
  ) : (
    <ToastProvider timeout={4200}>
      <DownloadToast message={message} />
    </ToastProvider>
  );
}
function DownloadToast({ message }: { message: string }) {
  const { add, close, toasts } = useToastManager();
  useEffect(() => {
    const id = add({ title: message, timeout: 4200 });
    return () => close(id);
  }, [message, add, close]);
  return (
    <ToastPortal>
      <ToastViewport
        role={undefined}
        aria-label={undefined}
        aria-live={undefined}
        className="pointer-events-none fixed right-6 bottom-6 z-40 max-w-[calc(100%-32px)] [@media(width<=760px)]:right-[14px] [@media(width<=760px)]:bottom-[calc(98px+env(safe-area-inset-bottom,0px))]"
      >
        {toasts
          .filter((toast) => toast.transitionStatus !== 'ending')
          .map((toast) => (
            <Toast
              key={toast.id}
              toast={toast}
              render={<output />}
              role={undefined}
              tabIndex={-1}
              aria-live="polite"
              aria-atomic="true"
              className="motion-element pointer-events-none flex max-w-[420px] items-center gap-[10px] rounded-[10px] border border-[#506274] bg-foreground px-[17px] py-[14px] text-[14px] text-white shadow-[0_8px_24px_#20344625] motion-safe:animate-reveal [&>.icon]:size-[19px]"
            >
              <Icon name="check" />
              <ToastTitle render={<span />} />
            </Toast>
          ))}
      </ToastViewport>
    </ToastPortal>
  );
}
function InlineFeedback({ message }: { message: string }) {
  return (
    <output
      aria-live="polite"
      aria-atomic="true"
      className="motion-element col-span-full flex items-center gap-[10px] rounded-[10px] border border-[#d4c4b6] bg-[#f4eee7] px-3 py-[10px] text-[14px] text-[#5d5149] motion-safe:animate-reveal [&>.icon]:size-[19px]"
    >
      <Icon name="check" />
      <span>{message}</span>
    </output>
  );
}
