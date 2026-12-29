import { Button } from '../../components/ui/button';
import { Icon } from '../../components/icon';
import { PageHeader } from '../../components/page-header';

export function CatalogHeader({
  scholarships,
  universities,
  destinations,
  onDestinations,
}: {
  scholarships: number;
  universities: number;
  destinations: number;
  onDestinations: () => void;
}) {
  return (
    <PageHeader
      title={'Explore opportunities'}
      description={'Find what fits your goals. Compare, then save your choices.'}
      pose="explore"
      context={[
        [scholarships, 'scholarships'],
        [universities, 'universities'],
        [destinations, 'destinations'],
      ]}
      actions={
        <Button
          variant="outline"
          onClick={onDestinations}
          className="border-[#baaa9e] bg-[#fffdfa] bg-none px-4 py-[10px] [@media(width<=540px)]:w-full"
        >
          <Icon name="globe" />
          {'Destinations'}
        </Button>
      }
    />
  );
}
