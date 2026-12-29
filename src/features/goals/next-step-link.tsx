import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { DialogClose } from '../../components/ui/dialog';
import type { nextStep } from './goals';
import { catalogSearch } from '../catalog/source';

export function NextStepLink({
  next,
  children,
  className,
  close = false,
}: {
  next: ReturnType<typeof nextStep>;
  children: ReactNode;
  className?: string;
  close?: boolean;
}) {
  const link =
    next.kind === 'profile' ? (
      <Link to="/profile" className={className}>
        {children}
      </Link>
    ) : next.kind === 'explore' ? (
      <Link to="/explore" search={catalogSearch.parse({})} className={className}>
        {children}
      </Link>
    ) : next.kind === 'submitted' ? (
      <Link to="/plans" search={{ status: 'submitted' }} className={className}>
        {children}
      </Link>
    ) : (
      <Link to="/plans/$planId" params={{ planId: next.plan!.id }} className={className}>
        {children}
      </Link>
    );
  return close ? <DialogClose render={link}>{children}</DialogClose> : link;
}
