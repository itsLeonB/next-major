import { getCookie } from '@tanstack/react-start/server';
import { readCalendar as readPublishedCalendar } from '../../../src/db/calendar.server';

export async function readCalendar() {
  const calendar = await readPublishedCalendar();
  // Keep the download fixture out of other journeys, including the legacy visual checks.
  if (!getCookie('calendar_download')) {
    calendar.schedules = calendar.schedules.filter((item) => item.id !== 'oxford-graduate');
  }
  return calendar;
}
