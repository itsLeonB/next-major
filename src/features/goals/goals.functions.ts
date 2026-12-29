import { createServerFn } from '@tanstack/react-start';
import { sessionInput } from '../plans/preparation';
import { profileInput, preferencesInput } from './goals';
import { studentGoals, updateProfile, updatePreferences } from './goals.server';

export const getGoals = createServerFn({ method: 'GET' })
  .validator(sessionInput)
  .handler(({ data }) => studentGoals(data.initiatingSessionId));
export const saveProfile = createServerFn({ method: 'POST' })
  .validator(profileInput)
  .handler(({ data: { initiatingSessionId, ...profile } }) =>
    updateProfile(initiatingSessionId, profile),
  );
export const savePreferences = createServerFn({ method: 'POST' })
  .validator(preferencesInput)
  .handler(({ data: { initiatingSessionId, ...preferences } }) =>
    updatePreferences(initiatingSessionId, preferences),
  );
