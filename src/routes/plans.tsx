import { createFileRoute, Outlet } from '@tanstack/react-router';
import { getSession } from '../features/auth/session.functions';
import { plansQuery } from '../features/plans/plans.queries';
import { PlansError } from '../features/plans/plans-page';
export const Route = createFileRoute('/plans')({
  beforeLoad: async () => ({ student: await getSession({ data: {} }) }),
  loader: async ({ context }) => {
    if (context.student) await context.queryClient.ensureQueryData(plansQuery(context.student.sessionId)).catch(() => undefined);
  },
  component: Outlet,
  errorComponent: PlansError,
});
