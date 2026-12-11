import { useId, useRef, useState, type ReactElement, type RefObject } from 'react';
import { useSignIn, useSignUp, useClerk } from '@clerk/tanstack-react-start';
import { Route } from '../../routes/__root';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Field, FieldGroup } from '../../components/ui/field';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogClose } from '../../components/ui/dialog';
import { authConfigured, useStudent } from './auth-provider';

export function LoginDialog({ trigger, children }: { trigger: ReactElement; children?: React.ReactNode }) {
  const { lang } = Route.useSearch();
  const t = (id: string, en: string) => lang === 'en' ? en : id;
  const popupRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  return <Dialog><DialogTrigger render={trigger}>{children}</DialogTrigger><DialogContent ref={popupRef} initialFocus={openType => openType === 'touch' ? popupRef.current : inputRef.current ?? closeRef.current} showCloseButton={false} className="max-w-[calc(100%-2rem)] sm:w-[460px]">
    <DialogHeader><DialogTitle>{t('Masuk dengan kode email', 'Sign in with an email code')}</DialogTitle><DialogDescription>{t('Rencanamu bersifat pribadi dan tersimpan di akunmu. Gunakan koneksi internet.', 'Your plans are private and saved to your account. An internet connection is required.')}</DialogDescription></DialogHeader>
    {authConfigured ? <EmailCodeForm inputRef={inputRef} /> : <p role="alert">{t('Login belum dikonfigurasi. Coba lagi setelah layanan tersedia.', 'Sign-in is not configured. Try again when the service is available.')}</p>}
    <DialogClose ref={closeRef} render={<Button variant="outline" />}>{t('Tutup', 'Close')}</DialogClose>
  </DialogContent></Dialog>;
}
function EmailCodeForm({ inputRef }: { inputRef: RefObject<HTMLInputElement | null> }) {
  const { lang } = Route.useSearch();
  const t = (id: string, en: string) => lang === 'en' ? en : id;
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
    setBusy(true); setError('');
    try {
      if (!sent) {
        const result = create ? await signUp.create({ emailAddress: email }) : await signIn.create({ identifier: email });
        if (result.error) throw result.error;
        const sentResult = create ? await signUp.verifications.sendEmailCode() : await signIn.emailCode.sendCode();
        if (sentResult.error) throw sentResult.error;
        setSent(true);
      } else {
        const result = create ? await signUp.verifications.verifyEmailCode({ code }) : await signIn.emailCode.verifyCode({ code });
        if (result.error) throw result.error;
        const attempt = create ? signUp : signIn;
        if (attempt.status !== 'complete') throw new Error('Verification incomplete');
        const completed = await attempt.finalize();
        if (completed.error) throw completed.error;
      }
    } catch {
      setError(t('Login gagal. Periksa email atau kode, lalu coba lagi. Untuk akun baru, pilih Buat akun.', 'Sign-in failed. Check your email or code and try again. For a new account, choose Create account.'));
    } finally { setBusy(false); }
  }
  const { sessionId } = useStudent();
  if (sessionId) return <p role="status">{t('Berhasil masuk. Tutup dialog untuk melanjutkan.', 'Signed in. Close this dialog to continue.')}</p>;
  return <form className="flex flex-col gap-4" onSubmit={event => { event.preventDefault(); if (!busy) void submit(); }}>
    <FieldGroup className="contents"><Field className="contents" data-invalid={Boolean(error)} data-disabled={busy}>
    <label htmlFor={id}>{sent ? t('Kode verifikasi', 'Verification code') : 'Email'}</label>
    <Input ref={inputRef} disabled={busy} id={id} name={sent ? 'code' : 'email'} className="min-h-11 rounded-xl border border-border bg-white px-3" type={sent ? 'text' : 'email'} inputMode={sent ? 'numeric' : 'email'} autoComplete={sent ? 'one-time-code' : 'email'} autoCapitalize="none" spellCheck={false} required pattern={sent ? '[0-9]{6}' : undefined} maxLength={sent ? 6 : 254} value={sent ? code : email} onChange={event => { sent ? setCode(event.target.value) : setEmail(event.target.value); setError(''); }} aria-describedby={error ? id + '-error' : undefined} aria-invalid={Boolean(error)} />
    {error && <p id={id + '-error'} role="alert">{error}</p>}
    </Field></FieldGroup>
    <Button type="submit" disabled={busy}>{busy ? t('Memproses…', 'Working…') : sent ? t('Verifikasi kode', 'Verify code') : t('Kirim kode email', 'Send email code')}</Button>
    {!sent && <Button type="button" variant="outline" disabled={busy} onClick={() => setCreate(!create)} aria-pressed={create}>{create ? t('Sudah punya akun? Masuk', 'Have an account? Sign in') : t('Buat akun', 'Create account')}</Button>}
    {sent && <><p role="status">{t('Kode terkirim. Periksa emailmu.', 'Code sent. Check your email.')}</p><Button type="button" variant="outline" disabled={busy} onClick={() => { setSent(false); setCode(''); }}>{t('Ubah email / kirim ulang', 'Change email / resend')}</Button></>}
    <div id="clerk-captcha" />
  </form>;
}
export function SignOutButton() {
  const { signOut } = useClerk();
  const { lang } = Route.useSearch();
  const [failed, setFailed] = useState(false);
  return <><Button variant="outline" onClick={() => { void signOut().catch(() => setFailed(true)); }}>{lang === 'en' ? 'Sign out' : 'Keluar'}</Button>{failed && <p role="alert">{lang === 'en' ? 'Could not sign out. Try again.' : 'Tidak dapat keluar. Coba lagi.'}</p>}</>;
}
