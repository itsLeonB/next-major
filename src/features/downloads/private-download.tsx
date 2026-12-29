import { useState, type ComponentProps } from 'react';
import { Button } from '../../components/ui/button';

import { downloadFile, type DownloadFile } from '../../lib/download';
import { usePlanAccount, usePendingFocus } from '../plans/use-plan-account';
import { DownloadFeedback } from './download-feedback';

type Props = Omit<ComponentProps<typeof Button>, 'onClick'> & {
  read: (sessionId: string) => Promise<DownloadFile | null>;
  success: string;
  empty?: string;
  onFeedback?: (message: string) => void;
};
export function PrivateDownload({
  read,
  success,
  empty,
  onFeedback,
  children,
  disabled,
  ...props
}: Props) {
  const { sessionId, account } = usePlanAccount();
  const [pending, setPending] = useState(false),
    [status, setStatus] = useState(''),
    [error, setError] = useState(false);
  const focus = usePendingFocus(pending);
  return (
    <>
      <Button
        {...props}
        type="button"
        disabled={disabled || pending || !sessionId}
        aria-busy={pending}
        onClick={async (event) => {
          if (!sessionId || pending || account.current !== sessionId) return;
          const initiating = sessionId;
          focus.current = event.currentTarget;
          setPending(true);
          setStatus('');
          setError(false);
          onFeedback?.('');
          try {
            if (!navigator.onLine) throw new Error('Download unavailable');
            const file = await read(initiating);
            // A closed view or changed session must never download a late private result.
            if (account.current !== initiating) return;
            if (file) downloadFile(file);
            const message = file ? success : (empty ?? '');
            if (onFeedback) onFeedback(message);
            else setStatus(message);
          } catch {
            if (account.current === initiating) {
              setError(true);
              setStatus('Could not download. Check your connection and try again.');
            }
          } finally {
            if (account.current === initiating) setPending(false);
          }
        }}
      >
        {children}
      </Button>
      {!pending && status && !error && <DownloadFeedback message={status} />}
      {(pending || error) && (
        <span role={error ? 'alert' : 'status'} className="block text-[13px] text-muted-foreground">
          {pending ? 'Preparing download…' : status}
        </span>
      )}
    </>
  );
}
