import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { readSession } from './session.server';
export const getSession = createServerFn({ method: 'GET' })
  .validator(z.object({}).strict())
  .handler(() => readSession());
