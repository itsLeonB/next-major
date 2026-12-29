import type { ComponentProps } from 'react';
import { cn } from '../../lib/utils';

function Alert({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div data-slot="alert" role="alert" className={cn('relative w-full', className)} {...props} />
  );
}
export { Alert };
