import { useId, useRef, useState, type ReactElement, type RefObject } from 'react';
import { useSignIn, useSignUp, useClerk } from '@clerk/tanstack-react-start';

import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Field, FieldGroup } from '../../components/ui/field';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from '../../components/ui/dialog';
import { authConfigured, useStudent } from './auth-provider';

export function LoginDialog({
  trigger,
  children,
}: {
  trigger: ReactElement;
  children?: React.ReactNode;
}) {
  const popupRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  return (
    <Dialog>
      <DialogTrigger render={trigger}>{children}</DialogTrigger>
      <DialogContent
        ref={popupRef}
        initialFocus={(openType) =>
          openType === 'touch' ? popupRef.current : (inputRef.current ?? closeRef.current)
        }
        showCloseButton={false}
        className="max-w-[calc(100%-2rem)] sm:w-[460px]"
      >
        <DialogHeader>
          <DialogTitle>{'Sign in with an email code'}</DialogTitle>
          <DialogDescription>
            {
              'Your plans are private and saved to your account. An internet connection is required.'
            }
          </DialogDescription>
        </DialogHeader>
        {authConfigured ? (
          <EmailCodeForm inputRef={inputRef} />
        ) : (
          <p role="alert">
            {'Sign-in is not configured. Try again when the service is available.'}
          </p>
        )}
        <DialogClose ref={closeRef} render={<Button variant="outline" />}>
          {'Close'}
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
function EmailCodeForm({ inputRef }: { inputRef: RefObject<HTMLInputElement | null> }) {
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [create, setCreate] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const id = useId();
  async function submit() {
    setBusy(true);
    setError('');
    try {
      if (!sent) {
        const result = create
          ? await signUp.create({ emailAddress: email })
          : await signIn.create({ identifier: email });
        if (result.error) throw result.error;
        const sentResult = create
          ? await signUp.verifications.sendEmailCode()
          : await signIn.emailCode.sendCode();
        if (sentResult.error) throw sentResult.error;
        setSent(true);
      } else {
        const result = create
          ? await signUp.verifications.verifyEmailCode({ code })
          : await signIn.emailCode.verifyCode({ code });
        if (result.error) throw result.error;
        const attempt = create ? signUp : signIn;
        if (attempt.status !== 'complete') throw new Error('Verification incomplete');
        const completed = await attempt.finalize();
        if (completed.error) throw completed.error;
      }
    } catch {
      setError(
        'Sign-in failed. Check your email or code and try again. For a new account, choose Create account.',
      );
    } finally {
      setBusy(false);
    }
  }
  const { sessionId } = useStudent();
  if (sessionId)
    return <output className="block">{'Signed in. Close this dialog to continue.'}</output>;
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) void submit();
      }}
    >
      <FieldGroup className="contents">
        <Field className="contents" data-invalid={Boolean(error)} data-disabled={busy}>
          <label htmlFor={id}>{sent ? 'Verification code' : 'Email'}</label>
          <Input
            ref={inputRef}
            disabled={busy}
            id={id}
            name={sent ? 'code' : 'email'}
            className="min-h-11 rounded-xl border border-border bg-white px-3"
            type={sent ? 'text' : 'email'}
            inputMode={sent ? 'numeric' : 'email'}
            autoComplete={sent ? 'one-time-code' : 'email'}
            autoCapitalize="none"
            spellCheck={false}
            required
            pattern={sent ? '[0-9]{6}' : undefined}
            maxLength={sent ? 6 : 254}
            value={sent ? code : email}
            onChange={(event) => {
              if (sent) setCode(event.target.value);
              else setEmail(event.target.value);
              setError('');
            }}
            aria-describedby={error ? id + '-error' : undefined}
            aria-invalid={Boolean(error)}
          />
          {error && (
            <p id={id + '-error'} role="alert">
              {error}
            </p>
          )}
        </Field>
      </FieldGroup>
      <Button type="submit" disabled={busy}>
        {busy ? 'Working…' : sent ? 'Verify code' : 'Send email code'}
      </Button>
      {!sent && (
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => setCreate(!create)}
          aria-pressed={create}
        >
          {create ? 'Have an account? Sign in' : 'Create account'}
        </Button>
      )}
      {sent && (
        <>
          <output className="block">{'Code sent. Check your email.'}</output>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => {
              setSent(false);
              setCode('');
            }}
          >
            {'Change email / resend'}
          </Button>
        </>
      )}
      <div id="clerk-captcha" />
    </form>
  );
}
export function SignOutButton() {
  const { signOut } = useClerk();
  const [failed, setFailed] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          void signOut().catch(() => setFailed(true));
        }}
      >
        {'Sign out'}
      </Button>
      {failed && <p role="alert">{'Could not sign out. Try again.'}</p>}
    </>
  );
}
