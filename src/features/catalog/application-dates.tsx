import { useEffect, useState } from 'react';
import type { ApplicationRound, PublishedDate } from './yaml-source';

type Schedule = ApplicationRound | NonNullable<ApplicationRound['routes']>[number];

export function display(value?: PublishedDate) {
  if (!value) return 'Unknown';
  return typeof value === 'string'
    ? value
    : [value.date, value.time, value.timeZone].filter(Boolean).join(' ');
}

function status(record: Schedule, now?: number) {
  if (now === undefined || record.verification.status !== 'confirmed') return 'Unknown';
  const { opens, closes } = record.applicationBounds;
  if (opens && now < opens.earliest) return 'Upcoming';
  if (closes && now >= closes.latest) return 'Closed';
  if (opens && now >= opens.latest && closes && now < closes.earliest) return 'Open';
  return 'Unknown';
}

export function ApplicationDates({ record }: { record: Schedule }) {
  const [now, setNow] = useState<number>();
  useEffect(() => {
    let timer: number;
    function refresh() {
      clearTimeout(timer);
      const current = Date.now();
      setNow(current);
      const next = Object.values(record.applicationBounds)
        .flatMap((date) => (date ? [date.earliest, date.latest] : []))
        .filter((time) => time > current);
      if (next.length)
        timer = window.setTimeout(refresh, Math.min(Math.min(...next) - current, 2_147_483_647));
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [record]);
  return (
    <>
      <p aria-live="polite">
        <strong>Application status:</strong> {status(record, now)}
      </p>
      {record.rolling && <p>Rolling admissions</p>}
      {'officialExistenceSources' in record ? (
        <>
          <p>
            <strong>Application window:</strong>{' '}
            {record.applicationWindow
              ? `${display(record.applicationWindow.opens)} to ${display(record.applicationWindow.closes)}`
              : 'Unknown'}
          </p>
          <p>
            <strong>Study intake:</strong> {display(record.studyIntake)}
          </p>
        </>
      ) : (
        <>
          {record.opens && (
            <p>
              <strong>Opens:</strong> {display(record.opens)}
            </p>
          )}
          <p>
            <strong>Deadline:</strong> {display(record.deadline)}
          </p>
        </>
      )}
      {record.milestones?.map((item, index) => (
        <p key={index}>
          <strong>{item.name}:</strong>{' '}
          {'period' in item
            ? `${display(item.period.start)} to ${display(item.period.end)}`
            : display(item.date)}
        </p>
      ))}
    </>
  );
}
