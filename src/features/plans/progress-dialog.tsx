import { cloneElement, useRef, type ReactNode, type ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogTrigger, DialogClose } from '../../components/ui/dialog';
import { Button } from '../../components/ui/button';
import { Icon } from '../../components/icon';
import { CatalogModal } from '../catalog/catalog-dialogs';

import { progressQuery, plansQuery } from './plans.queries';
import { goalsQuery } from '../goals/goals.queries';
import { PassportContent } from './passport-content';

export function ProgressDialog({
  sessionId,
  trigger,
  footer,
  render,
  label,
}: {
  sessionId: string;
  trigger?: ReactNode;
  footer?: ReactNode;
  render?: ReactElement<{ 'aria-label'?: string }>;
  label?: string;
}) {
  const query = useQuery(progressQuery(sessionId));
  const goals = useQuery(goalsQuery(sessionId));
  const plans = useQuery(plansQuery(sessionId));
  const focus = useRef<HTMLButtonElement>(null);
  const progress = query.data;
  return (
    <Dialog>
      <DialogTrigger
        ref={focus}
        render={
          render ? (
            cloneElement(render, {
              'aria-label': `${label} · Your journey passport${progress ? ` · ${progress.xp} XP` : ''}`,
            })
          ) : (
            <Button variant={trigger ? 'ghost' : 'outline'} />
          )
        }
      >
        {trigger ?? (
          <>
            <Icon name="passport" />
            {'Your journey passport'}
            {progress && ` · ${progress.xp} XP`}
          </>
        )}
      </DialogTrigger>
      <CatalogModal
        className="inset-0 m-auto h-fit translate-x-0 translate-y-0"
        finalFocus={focus}
        title={'Your journey passport.'}
        description={'Small reminders that you’re moving forward.'}
        footer={
          <>
            {footer}
            <DialogClose render={<Button />}>{'Continue my journey'}</DialogClose>
          </>
        }
      >
        {!progress || !goals.data || !plans.data ? (
          query.isError || goals.isError || plans.isError ? (
            <div role="alert">
              <p>{'Could not load progress.'}</p>
              <Button
                variant="outline"
                onClick={() => {
                  void query.refetch();
                  void goals.refetch();
                  void plans.refetch();
                }}
              >
                {'Try again'}
              </Button>
            </div>
          ) : (
            <output className="block">{'Loading progress…'}</output>
          )
        ) : (
          <PassportContent profile={goals.data.profile} plans={plans.data} progress={progress} />
        )}
      </CatalogModal>
    </Dialog>
  );
}
