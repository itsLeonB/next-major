import { createServerFn } from '@tanstack/react-start';
import { sessionInput } from '../plans/preparation';
import { createEventInput, editEventInput, removeEventInput } from './personal-events';
import { listEvents, createEvent, editEvent, removeEvent } from './personal-events.server';
export const getPersonalEvents = createServerFn({ method: 'GET' })
  .validator(sessionInput)
  .handler(({ data }) => listEvents(data.initiatingSessionId));
export const addPersonalEvent = createServerFn({ method: 'POST' })
  .validator(createEventInput)
  .handler(({ data }) => createEvent(data.initiatingSessionId, data.eventId, data.fields));
export const savePersonalEvent = createServerFn({ method: 'POST' })
  .validator(editEventInput)
  .handler(({ data }) =>
    editEvent(data.initiatingSessionId, data.eventId, data.fields, data.version),
  );
export const deletePersonalEvent = createServerFn({ method: 'POST' })
  .validator(removeEventInput)
  .handler(({ data }) => removeEvent(data.initiatingSessionId, data.eventId, data.version));
