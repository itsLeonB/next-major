import { createFileRoute } from '@tanstack/react-router';
import { PlanPage } from '../features/plans/plans-page';
export const Route = createFileRoute('/plans/$planId')({ component: Page });
function Page() {
  const { planId } = Route.useParams();
  return <PlanPage planId={planId} />;
}
