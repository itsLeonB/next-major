import type { ComponentProps } from 'react';
import { cn } from '../../lib/utils';

function Empty({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="empty" className={cn('min-w-0', className)} {...props} />;
}
export { Empty };
