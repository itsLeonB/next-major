import { Button } from './ui/button';
import { Guide } from './guide';
import { Icon } from './icon';
import { cn } from '../lib/utils';

export function Footer({ guideClassName }: { guideClassName?: string }) {
  return (
    <footer className="mt-8 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-[18px] border border-border bg-[#fffdfb] px-[22px] py-[18px] text-[13px] text-muted-foreground [@media(width<=760px)]:grid-cols-1 [@media(width<=760px)]:gap-[10px] [@media(width<=760px)]:p-4">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <div className="grid min-w-0 gap-1">
          <strong className="text-[18px] text-foreground">
            Next<em className="not-italic text-[#e75310]">Major</em>
          </strong>
          <p>{'Your next chapter starts here.'}</p>
        </div>
        <Guide
          trigger={
            <Button
              variant="outline"
              className={cn('hidden [@media(width<=760px)]:inline-flex', guideClassName)}
            >
              <Icon name="help" />
              {'Guide'}
            </Button>
          }
        />
      </div>
      <p className="flex items-center gap-2 [@media(width<=760px)]:border-t [@media(width<=760px)]:border-border [@media(width<=760px)]:pt-[10px] [@media(width<=760px)]:pr-9 [&>.icon]:size-4 [&>.icon]:text-[#9a3717]">
        <Icon name="external" />
        {'Applications are submitted through official portals.'}
      </p>
    </footer>
  );
}
