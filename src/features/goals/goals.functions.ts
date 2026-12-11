import { createServerFn } from '@tanstack/react-start';
import { sessionInput } from '../plans/preparation';
import { profileInput, preferencesInput } from './goals';
import { studentGoals, updateProfile, updatePreferences, preferredCatalog } from './goals.server';
import { catalogReadInput } from '../catalog/source';

export const getPreferredCatalog = createServerFn({ method: 'GET' }).validator(catalogReadInput.extend(sessionInput.shape).strict()).handler(({ data }) => preferredCatalog(data.initiatingSessionId, data.language, data.filters));
export const getGoals = createServerFn({ method: 'GET' }).validator(sessionInput).handler(({ data }) => studentGoals(data.initiatingSessionId));
export const saveProfile = createServerFn({ method: 'POST' }).validator(profileInput).handler(({ data: { initiatingSessionId, ...profile } }) => updateProfile(initiatingSessionId, profile));
export const savePreferences = createServerFn({ method: 'POST' }).validator(preferencesInput).handler(({ data: { initiatingSessionId, ...preferences } }) => updatePreferences(initiatingSessionId, preferences));
