import { useRef, useState } from 'react';
import { Button } from '../../components/ui/button';
import { Dialog, DialogClose, DialogTrigger } from '../../components/ui/dialog';
import { Icon } from '../../components/icon';

import { CatalogModal } from '../catalog/catalog-dialogs';
import { PrivateDownload } from '../downloads/private-download';
import { downloadFile } from '../../lib/download';
import { getPlan } from './plans.functions';
import { getTasks } from '../tasks/tasks.functions';
import { planSummary, essayTemplate } from './plan-download';
import { DownloadFeedback } from '../downloads/download-feedback';

export function PlanDownload({
  planId,
  onFeedback,
}: {
  planId: string;
  onFeedback: (message: string) => void;
}) {
  return (
    <PrivateDownload
      onFeedback={onFeedback}
      variant="outline"
      className="mt-4 w-full px-[13px]"
      success={'Plan summary ready to download.'}
      read={async (initiatingSessionId) => {
        const [plan, tasks] = await Promise.all([
          getPlan({ data: { initiatingSessionId, planId } }),
          getTasks({ data: { initiatingSessionId } }),
        ]);
        return {
          filename: `NextMajor_Plan_${plan.opportunityId}.txt`,
          content: planSummary(plan, tasks),
        };
      }}
    >
      <Icon name="download" />
      {'Download plan summary'}
    </PrivateDownload>
  );
}
export function EssayOutline({ textLink = false }: { textLink?: boolean }) {
  const focus = useRef<HTMLButtonElement>(null);
  const [status, setStatus] = useState<{ message: string; sequence: number } | null>(null);
  return (
    <Dialog onOpenChange={() => setStatus(null)}>
      <DialogTrigger
        render={
          <Button
            ref={focus}
            variant={textLink ? 'link' : 'outline'}
            className={
              textLink
                ? 'mt-[15px] px-0'
                : 'rounded-[10px] px-4 py-[10px] [@media(width<=540px)]:ml-10'
            }
          />
        }
      >
        {textLink ? (
          <>
            <Icon name="book" />
            {'Need help with your essay?'}
          </>
        ) : (
          'Open essay outline'
        )}
      </DialogTrigger>
      <CatalogModal
        feedback={
          status && <DownloadFeedback key={status.sequence} message={status.message} inDialog />
        }
        finalFocus={focus}
        title={'Start with a real story.'}
        description={'This outline helps organize your ideas; it is not a ready-to-submit answer.'}
        footer={
          <>
            <DialogClose
              render={<Button variant="outline" className="[@media(width>540px)]:px-4" />}
            >
              {'Back'}
            </DialogClose>
            <Button
              onClick={() => {
                downloadFile({ filename: 'NextMajor_Essay_Outline.txt', content: essayTemplate });
                setStatus((previous) => ({
                  message: 'Essay outline ready to download.',
                  sequence: (previous?.sequence ?? 0) + 1,
                }));
              }}
            >
              <Icon name="download" />
              {'Download outline'}
            </Button>
          </>
        }
      >
        <div className="rounded-xl border border-[#e4dcd3] bg-[#f7f3ee] p-[18px] text-[15px] leading-[1.8] whitespace-pre-wrap wrap-anywhere">
          {essayTemplate}
        </div>
      </CatalogModal>
    </Dialog>
  );
}
