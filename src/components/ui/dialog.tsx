import * as React from 'react';
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { cn } from '@/lib/utils';

import { Button } from '@/components/ui/button';
import { XIcon } from 'lucide-react';

function Dialog({ ...props }: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({ className, ...props }: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        'motion-element fixed inset-0 isolate z-50 bg-[#302d32]/[.38] data-closed:pointer-events-none motion-safe:data-open:animate-[fade-in_220ms_ease-out_both]',
        className,
      )}
      {...props}
    />
  );
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  ref,
  initialFocus,
  finalFocus,
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean;
}) {
  const popupRef = React.useRef<HTMLDivElement | null>(null);
  const portalRef = React.useRef<HTMLDivElement | null>(null);
  const nestedRef = React.useRef(false);
  const setPopupRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      popupRef.current = node;
      const cleanup = typeof ref === 'function' ? ref(node) : undefined;
      if (ref && typeof ref !== 'function') ref.current = node;
      return () => {
        popupRef.current = null;
        if (typeof cleanup === 'function') cleanup();
        else if (typeof ref === 'function') ref(null);
        else if (ref) ref.current = null;
      };
    },
    [ref],
  );
  return (
    <DialogPortal ref={portalRef}>
      <DialogOverlay forceRender />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(
          'motion-element fixed top-1/2 left-1/2 z-50 grid max-h-[90dvh] w-[680px] max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-5 overflow-auto rounded-[18px] border border-border bg-popover p-6 text-[16px] text-popover-foreground shadow-shell motion-safe:data-open:animate-dialog',
          className,
        )}
        {...props}
        ref={setPopupRef}
        initialFocus={(openType) => {
          const popup = popupRef.current;
          const target =
            typeof initialFocus === 'function'
              ? initialFocus(openType)
              : typeof initialFocus === 'object'
                ? initialFocus.current
                : (initialFocus ?? (openType === 'touch' ? popup : true));
          nestedRef.current = popup?.hasAttribute('data-nested') ?? false;
          if (!nestedRef.current) return target;
          if (
            !popup?.isConnected ||
            !popup.hasAttribute('data-open') ||
            popup.hasAttribute('data-nested-dialog-open') ||
            popup.contains(popup.ownerDocument.activeElement)
          )
            return false;
          // Nested entry must finish before the first frame; false prevents a second library focus.
          if (target instanceof HTMLElement && target.isConnected && popup.contains(target))
            target.focus({ preventScroll: true });
          return false;
        }}
        finalFocus={
          typeof finalFocus === 'object'
            ? () => {
                if (!nestedRef.current) return finalFocus.current;
                const target = finalFocus.current;
                const parent = target?.closest('[role="dialog"]');
                const active = target?.ownerDocument.activeElement ?? null;
                if (
                  !target?.isConnected ||
                  !parent?.matches('[data-open]:not([data-nested-dialog-open])') ||
                  target.closest('[inert], [hidden]') ||
                  target.matches(':disabled, [aria-disabled="true"]') ||
                  !target.checkVisibility()
                )
                  return false;
                if (
                  active === target ||
                  (active !== target.ownerDocument.body && !portalRef.current?.contains(active))
                )
                  return false;
                return target;
              }
            : finalFocus
        }
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            render={<Button variant="ghost" className="absolute top-2 right-2" size="icon" />}
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="dialog-header" className={cn('flex flex-col gap-2', className)} {...props} />
  );
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<'div'> & {
  showCloseButton?: boolean;
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        '-mx-4 -mb-4 flex flex-col-reverse gap-2 rounded-b-xl border-t bg-muted/50 p-4 sm:flex-row sm:justify-end',
        className,
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close render={<Button variant="outline" />}>Close</DialogPrimitive.Close>
      )}
    </div>
  );
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('font-heading text-[24px] leading-[1.25] font-bold', className)}
      {...props}
    />
  );
}

function DialogDescription({ className, ...props }: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        'text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground',
        className,
      )}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
