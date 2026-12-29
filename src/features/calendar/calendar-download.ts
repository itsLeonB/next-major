import type { PublicCalendarEvent } from '../../db/calendar.server';
import type { PersonalDate } from './private-calendar';
import { validDate } from './calendar-model';

type OfficialDate = Pick<
  PublicCalendarEvent,
  'id' | 'start' | 'end' | 'title' | 'note' | 'sourceUrl'
> & { kind: 'official' | 'reference'; opportunity: { name: string } };
export type DownloadDate = OfficialDate | PersonalDate;
// Catalog IDs join bounded source IDs and a field; encoded Milestone names have no length cap.
const validID = (id: string) =>
  /^[a-z0-9_-]{1,180}$/i.test(id) ||
  /^catalog_[a-z0-9-]{1,180}_[a-z0-9-]{1,180}_[a-z0-9-]{0,180}_(?:[a-z0-9]{1,20}|milestone(?:[0-9a-f]{4})+)$/.test(
    id,
  );
const escapeICS = (value: string) =>
  value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
function fold(line: string) {
  const lines: string[] = [];
  let part = '',
    size = 0;
  for (const character of line) {
    const bytes = new TextEncoder().encode(character).length;
    if (size + bytes > 72) {
      lines.push(part);
      part = ' ';
      size = 1;
    }
    part += character;
    size += bytes;
  }
  return [...lines, part].join('\r\n');
}
function safeURL(value: string) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
      ? url.href
      : '';
  } catch {
    return '';
  }
}
function exclusiveEnd(date: string) {
  const end = new Date(date + 'T12:00:00Z');
  end.setUTCDate(end.getUTCDate() + 1);
  return end.toISOString().slice(0, 10).replaceAll('-', '');
}
export function calendarICS(events: readonly DownloadDate[], now = new Date()) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NextMajor//Scholarship calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:NextMajor scholarship calendar`,
  ];
  const stamp = now
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
  const seen = new Set<string>();
  for (const event of events) {
    if (
      event.kind === 'reference' ||
      !validID(event.id) ||
      !validDate(event.start) ||
      !validDate(event.end) ||
      event.end < event.start ||
      seen.has(event.id)
    )
      continue;
    const personal = event.kind === 'personal';
    if (personal && (!event.title.trim() || (event.subtype === 'target' && !event.plan))) continue;
    const timed = personal && !event.allDay;
    if (
      timed &&
      (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(event.time) ||
        !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(event.endTime) ||
        (event.start === event.end && event.endTime < event.time))
    )
      continue;
    seen.add(event.id);
    const prefix = personal
      ? event.subtype === 'event'
        ? 'Personal event'
        : event.subtype === 'task'
          ? 'Personal task'
          : 'Personal target'
      : 'Official schedule';
    const name = personal
      ? event.subtype === 'target'
        ? event.plan!.source.name
        : event.title
      : event.opportunity.name;
    const url = safeURL(personal ? event.url : event.sourceUrl);
    const description = (
      personal
        ? [
            event.title,
            event.note,
            event.plan ? `Linked plan: ${event.plan.source.name}` : '',
            url ? `Your link: ${url}` : '',
            timed
              ? 'Personal date set by you. Times use your local calendar time, not a verified application deadline.'
              : 'Personal date set by you. This is an all-day entry, not a verified application deadline.',
          ]
        : [
            event.title,
            event.note,
            `Source: ${url}`,
            'Recheck the provider’s current announcement. All-day dates do not represent an exact closing time.',
          ]
    )
      .filter(Boolean)
      .join('\n');
    const id =
      personal && event.subtype === 'target' ? `personal-${event.plan!.opportunityId}` : event.id;
    if (personal && !/^[a-z0-9_-]{1,180}$/i.test(id)) continue;
    lines.push(
      'BEGIN:VEVENT',
      `UID:nextmajor-calendar-${id}@nextmajor.local`,
      `DTSTAMP:${stamp}`,
      ...(timed
        ? [
            `DTSTART:${event.start.replaceAll('-', '')}T${event.time.replace(':', '')}00`,
            `DTEND:${event.end.replaceAll('-', '')}T${event.endTime.replace(':', '')}00`,
          ]
        : [
            `DTSTART;VALUE=DATE:${event.start.replaceAll('-', '')}`,
            `DTEND;VALUE=DATE:${exclusiveEnd(event.end)}`,
          ]),
      `SUMMARY:${escapeICS(prefix + ': ' + name)}`,
      `DESCRIPTION:${escapeICS(description)}`,
      ...(personal && event.location ? [`LOCATION:${escapeICS(event.location)}`] : []),
      ...(url ? [`URL:${escapeICS(url)}`] : []),
      'END:VEVENT',
    );
  }
  return [...lines, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
