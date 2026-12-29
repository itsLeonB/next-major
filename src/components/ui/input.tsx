import * as React from 'react';
import { Input as InputPrimitive } from '@base-ui/react/input';
import { cn } from '@/lib/utils';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        'h-[46px] w-full min-w-0 border-0 bg-transparent py-[10px] text-[16px] leading-[1.35] text-foreground placeholder:text-muted-foreground focus-visible:outline-none',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
