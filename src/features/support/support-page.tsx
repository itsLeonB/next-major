import { Badge } from '../../components/ui/badge';
import { Alert } from '../../components/ui/alert';
import { useRef, useState } from 'react';

import { Footer } from '../../components/footer';
import { Icon } from '../../components/icon';
import { ToggleGroup, ToggleGroupItem } from '../../components/ui/toggle-group';
import { Button, buttonVariants } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Dialog, DialogTrigger, DialogClose } from '../../components/ui/dialog';
import { CatalogModal } from '../catalog/catalog-dialogs';
import { cn } from '../../lib/utils';
import config from '../../../assets/support.json';

const currency = (amount: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
const panel =
  'min-w-0 rounded-[20px] border border-[#e4dcd3] bg-[#fffdfb] shadow-[0_4px_14px_#5032240b]';
const heading = 'text-[18px] leading-[1.25] font-bold tracking-[-.025em]';
const grid =
  'grid grid-cols-[repeat(auto-fit,minmax(min(100%,22.5rem),1fr))] items-stretch gap-[clamp(14px,2vw,22px)]';

export function SupportPage() {
  const [amount, setAmount] = useState(25000);
  const [input, setInput] = useState('25000');
  const [corrected, setCorrected] = useState(false);
  const [replay, setReplay] = useState(0);
  const demoFocus = useRef<HTMLButtonElement>(null);
  const imageType = /^data:image\/(png|jpeg|webp);base64,/.exec(config.qrisImage)?.[1];
  const ready = Boolean(imageType && config.recipientName);
  const image = ready ? `/assets/support-qris.${imageType}` : '';
  const scene = (value: number) =>
    value >= 50000
      ? ({
          key: 'rendang',
          icon: 'meal',
          title: 'Nasi rendang',
          caption: 'Rendang hits different.',
          alt: 'Majo enjoying rice and rendang',
        } as const)
      : value >= 25000
        ? ({
            key: 'coffee',
            icon: 'coffee',
            title: 'Coffee Latte',
            caption: 'Latte now, lock in later.',
            alt: 'Majo enjoying a latte',
          } as const)
        : ({
            key: 'noodles',
            icon: 'bowl',
            title: 'Indomie with egg',
            caption: 'Instant noodles. Instant mood boost.',
            alt: 'Majo eating instant noodles with a fried egg',
          } as const);
  const current = scene(amount);
  function updateInput(value: string) {
    setInput(value);
    const number = Number(value);
    setAmount(Number.isFinite(number) ? Math.max(0, Math.min(10000000, Math.floor(number))) : 0);
  }
  function finishInput(value: string) {
    const number = Number(value);
    const next = Math.max(
      1000,
      Math.min(10000000, Math.floor(Number.isFinite(number) ? number : 25000)),
    );
    setCorrected(!Number.isFinite(number) || number !== next);
    setInput(String(next));
    setAmount(next);
  }
  // Native change also commits Enter and number-step actions; React onChange handles typing.
  function amountRef(node: HTMLInputElement | null) {
    if (!node) return;
    const commit = () => finishInput(node.value);
    node.addEventListener('change', commit);
    return () => node.removeEventListener('change', commit);
  }
  return (
    <>
      <div className={cn('coffee-layout', grid)}>
        <section
          className={cn('coffee-counter relative flex flex-col overflow-hidden', panel)}
          aria-labelledby="coffeeTitle"
        >
          <div className="coffee-banner grid grid-cols-[minmax(0,1fr)_minmax(0,clamp(100px,34%,180px))] items-center gap-y-[10px] gap-x-[clamp(12px,2vw,22px)] bg-[#ffecd9] px-6 py-[22px] [@media(width<=1120px)]:p-5 [@media(width<=540px)]:grid-rows-[auto_auto_auto] [@media(width<=540px)]:px-[18px] [@media(width<=540px)]:py-4 [@media(width<=360px)]:gap-[10px] [@media(width<=360px)]:p-4">
            <div className="coffee-intro col-start-1 row-start-1 grid min-w-0 gap-[10px] [@media(width<=540px)]:contents">
              <h1
                id="coffeeTitle"
                className="col-start-1 row-start-1 text-[clamp(1.5rem,2.2vw,1.875rem)] leading-[1.2] font-bold tracking-[-.035em] text-balance [@media(width<=540px)]:col-span-full [@media(width<=540px)]:text-[24px] [@media(width<=540px)]:text-wrap"
              >
                {'A little treat for '}
                <em className="not-italic text-[#9b3515]">Majo.</em>
              </h1>
              <p className="coffee-description col-start-1 row-start-2 text-[15px] leading-[1.5] text-muted-foreground [@media(width<=540px)]:self-center">
                {'Help us keep scholarship information up to date and make study planning easier.'}
              </p>
              <div
                className="coffee-note col-start-1 row-start-3 grid min-w-0 gap-[3px] border-l-2 border-[#c98a68] pl-[10px] text-muted-foreground [@media(width<=540px)]:col-span-full"
                aria-live="polite"
                aria-atomic="true"
              >
                <strong className="block text-[14px] leading-[1.4] font-bold text-[#9b3515]">
                  {current.title}
                </strong>
                <p className="text-[14px] leading-[1.5]">{current.caption}</p>
              </div>
            </div>
            <div className="coffee-scene relative isolate col-start-2 row-start-1 grid min-w-0 place-items-center before:absolute before:-z-10 before:aspect-square before:w-[90%] before:self-center before:rounded-full before:bg-[#f8dabe] before:content-[''] [@media(width<=540px)]:row-start-2">
              <img
                key={current.key + replay}
                className="support-mascot relative z-1 block size-[180px] max-w-full origin-[50%_85%] object-contain [@media(width<=1120px)]:size-40 [@media(901px<=width<=1180px)]:size-32 [@media(width<=540px)]:size-[130px] [@media(width<=360px)]:size-[110px]"
                data-meal={current.key}
                src={`/assets/majo-v14/${current.key}.webp`}
                alt={current.alt}
                width="180"
                height="180"
                fetchPriority="high"
              />
            </div>
          </div>
          <div className="coffee-choices grid flex-1 content-center border-t border-[#e4dcd3] px-6 pt-5 pb-6 [@media(width<=1120px)]:px-5 [@media(width<=1120px)]:pt-[18px] [@media(width<=1120px)]:pb-5 [@media(width<=540px)]:p-[18px] [@media(width<=360px)]:p-4">
            <h2 className={cn(heading, 'mb-3')}>{'Choose your treat'}</h2>
            <ToggleGroup
              value={[String(amount)]}
              onValueChange={(values) => {
                if (values[0]) setAmount(Number(values[0]));
              }}
              className="coffee-options mb-4 grid w-full grid-cols-3 gap-2 rounded-none border-0 bg-none p-0 shadow-none [@media(width<=540px)]:grid-cols-1"
              aria-label={'Suggested amounts'}
            >
              {[15000, 25000, 50000].map((value) => {
                const option = scene(value);
                return (
                  <ToggleGroupItem
                    value={String(value)}
                    key={value}
                    className="support-tier motion-element flex h-auto text-[16px] leading-[1.55] font-normal whitespace-normal aria-pressed:font-normal motion-safe:aria-pressed:animate-none! [@media(360px<width<=480px)]:px-3 [@media(width<=360px)]:px-3 min-h-[76px] flex-col items-center justify-center gap-[5px] rounded-xl border border-[#c9b8aa] bg-white px-[7px] py-[10px] text-[#5d5149] transition-[background-color,color,border-color,box-shadow,transform] duration-140 ease-nextmajor hover:border-[#a77a58] hover:bg-[#fff4e9] aria-pressed:border-primary aria-pressed:bg-[#fff0e3] aria-pressed:text-[#9b3515] aria-pressed:shadow-[inset_0_0_0_1px_var(--color-primary)] active:bg-[#f9dfc9] aria-pressed:active:bg-[#f9dfc9] active:[transform:scale(.98)] [@media(width<=540px)]:min-h-[58px] [@media(width<=540px)]:flex-row [@media(width<=540px)]:justify-start [@media(width<=540px)]:gap-3 [@media(width<=540px)]:px-3 [@media(width<=540px)]:text-left"
                    onClick={() => {
                      setAmount(value);
                      setInput(String(value));
                      setCorrected(false);
                      setReplay((count) => count + 1);
                    }}
                  >
                    <Icon name={option.icon} />
                    <span className="block min-w-0 wrap-anywhere [@media(width<=540px)]:flex [@media(width<=540px)]:flex-1 [@media(width<=540px)]:flex-wrap [@media(width<=540px)]:items-center [@media(width<=540px)]:justify-between [@media(width<=540px)]:gap-x-[10px] [@media(width<=540px)]:gap-y-[3px]">
                      <strong className="block text-[15px] leading-[1.55] font-bold whitespace-nowrap">
                        {currency(value)}
                      </strong>
                      <small className="mt-[3px] block text-[13px] leading-[1.45] [@media(width<=540px)]:mt-0">
                        {option.title}
                      </small>
                    </span>
                  </ToggleGroupItem>
                );
              })}
            </ToggleGroup>
            <div className="field">
              <label htmlFor="supportAmount" className="mb-[7px] block text-[14px] font-[650]">
                {'Or choose your amount'}
              </label>
              <div className="flex items-center overflow-hidden rounded-lg border border-[#c9b8aa] bg-white focus-within:outline-3 focus-within:outline-[#a9360f] focus-within:outline-offset-2">
                <span className="border-r border-[#e4dcd3] bg-muted px-[14px] py-3 text-[14px] text-[#5d5149]">
                  Rp
                </span>
                <Input
                  ref={amountRef}
                  id="supportAmount"
                  type="number"
                  inputMode="numeric"
                  min="1000"
                  max="10000000"
                  step="1"
                  value={input}
                  className="h-auto flex-1 rounded-none bg-white px-3 py-[11px] leading-[1.55]"
                  aria-describedby="supportAmountHint supportAmountFeedback"
                  onChange={(event) => updateInput(event.target.value)}
                />
              </div>
              <small
                id="supportAmountHint"
                className="mt-[6px] block text-[13px] text-muted-foreground"
              >
                Rp1.000–Rp10.000.000.{' '}
                {ready
                  ? 'Enter this amount again in your payment app.'
                  : 'Change the amount to try the preview. No money is sent.'}
              </small>
              <small
                id="supportAmountFeedback"
                role="status"
                hidden={!corrected}
                className="mt-[6px] block text-[13px] text-muted-foreground"
              >
                {corrected
                  ? `Amount adjusted to ${currency(amount)}. Choose between Rp1.000 and Rp10.000.000.`
                  : ''}
              </small>
            </div>
          </div>
        </section>
        <aside
          className={cn(
            'coffee-ticket relative flex flex-col p-5 [@media(width<=540px)]:p-[18px] [@media(width<=360px)]:p-4',
            panel,
          )}
          aria-labelledby="qrisTitle"
        >
          <div className="flex flex-wrap items-center justify-between gap-[14px] border-b border-dashed border-[#c9b8aa] pb-3">
            <h2 id="qrisTitle" className={heading}>
              {ready ? 'QRIS NextMajor' : 'QRIS preview'}
            </h2>
            {ready ? (
              <Icon name="coffee" />
            ) : (
              <Badge className="leading-[1.55] bg-transparent rounded-[5px] border-2 border-[#b3552a] px-[7px] py-[3px] text-[12px] font-extrabold tracking-[.04em] text-[#9a3c16]">
                DEMO
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-3 text-[14px] text-muted-foreground">
            <span>{ready ? 'Your contribution' : 'Example amount'}</span>
            <strong className="text-[24px] font-bold text-foreground" aria-live="polite">
              {currency(amount)}
            </strong>
          </div>
          {ready ? (
            <div className="my-auto flex flex-col items-center gap-3 rounded-xl border border-[#e4dcd3] p-5 [&_p]:text-center [&_p]:text-[14px] [&_p]:text-[#526172]">
              <img
                src={image}
                alt={'QRIS · ' + config.recipientName}
                width="300"
                height="300"
                className="aspect-square h-auto w-full max-w-[300px] bg-white object-contain"
              />
              <strong>{config.recipientName}</strong>
              {config.providerName && <p>{config.providerName}</p>}
              <a
                className={cn(buttonVariants(), 'w-full')}
                href={image}
                download="NextMajor_QRIS.png"
              >
                <Icon name="download" />
                {'Save QRIS image'}
              </a>
              <p className="text-center text-[14px] text-muted-foreground">
                {
                  'Scan the code, check the recipient name, and enter the amount in your payment app.'
                }
              </p>
            </div>
          ) : (
            <div className="qr-preview my-auto text-center">
              <img
                className="mx-auto block aspect-[360/420] h-auto w-full max-w-[190px] rounded-[10px] bg-white"
                src="/assets/qris-demo.svg"
                alt={'NextMajor QRIS example. DEMO, not a payment code.'}
                width="360"
                height="420"
              />
              <p className="mt-[10px] text-[14px] leading-[1.6] text-muted-foreground">
                <strong className="font-bold text-[#9b3515]">
                  {'Design preview. Not for payment.'}
                </strong>
                <br />
                {'This code contains only a demo message. An issued QRIS is not connected yet.'}
              </p>
              <Dialog>
                <DialogTrigger
                  render={
                    <Button
                      ref={demoFocus}
                      variant="outline"
                      className="mt-3 w-full px-4 py-[10px]"
                    />
                  }
                >
                  <Icon name="info" />
                  {'About this demo QR'}
                </DialogTrigger>
                <CatalogModal
                  className="inset-0 m-auto h-fit translate-x-0 translate-y-0"
                  finalFocus={demoFocus}
                  title={'Demo QR, no transaction'}
                  description={'A preview of the support page design.'}
                  footer={<DialogClose render={<Button />}>{'Got it'}</DialogClose>}
                >
                  <Alert
                    role={undefined}
                    className="flex items-start gap-[10px] rounded-[10px] border border-[#edd1b0] bg-[#fff3e4] px-4 py-[14px] text-[14px] text-[#795235] [&>.icon]:mt-[2px] [&>.icon]:size-[19px]"
                  >
                    <Icon name="info" />
                    <p>
                      {
                        'This code contains the text “NEXTMAJOR DEMO - NO PAYMENT”. It has no recipient account, payment instruction, or transaction amount.'
                      }
                    </p>
                  </Alert>
                  <p className="mt-4 text-[13px] text-muted-foreground">
                    {
                      'The amount you choose only changes this page’s preview. An issued QRIS will appear once the owner adds a code from a payment provider.'
                    }
                  </p>
                </CatalogModal>
              </Dialog>
            </div>
          )}
          <p className="mt-[14px] border-t border-dashed border-[#c9b8aa] pt-3 text-[13px] leading-[1.6] text-muted-foreground">
            {
              'Optional. Every feature and XP reward stays the same, with or without a contribution.'
            }
            {ready && (
              <>
                <br />
                {
                  'Check payment status in your bank or wallet app. NextMajor does not automatically confirm payments.'
                }
              </>
            )}
          </p>
        </aside>
      </div>
      <div className={cn(grid, "mt-[clamp(14px,2vw,22px)] after:content-['']")}>
        <section
          className={cn('support-impact p-[clamp(16px,3vw,24px)]', panel)}
          aria-labelledby="supportImpactTitle"
        >
          <h2 id="supportImpactTitle" className={heading}>
            {'What your support helps with'}
          </h2>
          <ul className="mt-[10px] grid text-[15px] text-muted-foreground">
            {(
              [
                ['search', 'Scholarship research', 'Checking scholarship sources and updates.'],
                [
                  'calendar',
                  'Study planning tools',
                  'Maintaining the calendar, checklists, and study plans.',
                ],
                [
                  'settings',
                  'Site maintenance',
                  'Keeping NextMajor easy to use on phones and computers.',
                ],
              ] as const
            ).map(([icon, title, copy]) => (
              <li
                key={icon}
                className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-[10px] border-t border-[#e4dcd3] py-2 first:border-0 last:pb-0"
              >
                <span className="grid size-9 place-items-center rounded-[10px] bg-[#f8e7d8] text-[#9b3515]">
                  <Icon name={icon} />
                </span>
                <div>
                  <h3 className="mb-[2px] text-[15px] leading-[1.25] font-bold tracking-[-.015em] text-foreground">
                    {title}
                  </h3>
                  <p>{copy}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <Footer guideClassName="px-4 py-[10px]" />
    </>
  );
}
