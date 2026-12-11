import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { DialogClose } from '../../components/ui/dialog';
import { Route } from '../../routes/__root';
import type { nextStep } from './goals';
import { catalogSearch } from '../catalog/source';

export function NextStepLink({ next, children, className, close = false }: { next: ReturnType<typeof nextStep>; children: ReactNode; className?: string; close?: boolean }) {
  const search = Route.useSearch();
  const link = next.kind === 'profile' ? <Link to="/profile" search={search} className={className}>{children}</Link> : next.kind === 'explore' ? <Link to="/explore" search={{ ...search, ...catalogSearch.parse({}) }} className={className}>{children}</Link> : next.kind === 'submitted' ? <Link to="/plans" search={{ ...search, status: 'submitted' }} className={className}>{children}</Link> : <Link to="/plans/$planId" params={{ planId: next.plan!.id }} search={search} className={className}>{children}</Link>;
  return close ? <DialogClose render={link}>{children}</DialogClose> : link;
}
