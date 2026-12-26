import type { CatalogEvidence } from './yaml-source';
import type { StudyMatch } from './study-match';
import { departureTerms } from './departure';
import { countryNames } from './country-names';
import { StudyTerms } from './catalog-display';

const labels = {
  noDeparture: 'Scholarship departure terms',
  nationality: 'Indonesian citizenship', attendance: 'Required steps', residence: 'No legal residence required', noPriorTies: 'No required prior foreign ties',
  studyMode: 'Master’s study', degreeProgramId: 'Degree program', degreeLevel: 'Degree level', destinationCountry: 'Destination', subject: 'Subject', teachingLanguage: 'Teaching language' };

export function MatchDetails({ match, catalog }: { match: StudyMatch; catalog: CatalogEvidence }) {
  const option = catalog.studyOptions?.find(item => item.id === match.id);
  if (!option) return null;
  const round = catalog.rounds?.find(item => item.id === option.roundId);
  const route = round?.routes?.find(item => item.id === option.routeId);
  const findings = { ...catalog.sharedFindings, ...option.findings };
  return <section aria-label={match.label} className="my-5 grid gap-2 text-[15px] wrap-anywhere">
    <h3 className="text-[17px] font-bold">{match.label}</h3>
    <StudyTerms option={match}/>
    {round && <p>{[round.name, route?.name].filter(Boolean).join(' · ')}</p>}
    {option.pastTerms && <div>
      <strong>{option.pastTerms.year} terms · No new application confirmed</strong>
      <p>Assumption: {option.pastTerms.assumption}</p>
      <p>Still to check: {option.pastTerms.gap}</p>
      <Sources sources={option.pastTerms.sources}/>
    </div>}
    {Object.entries(findings).map(([key, fact]) => <div key={key}>
      <strong>{labels[key as keyof typeof labels]}: {key !== 'noDeparture' && 'result' in fact && fact.result === 'fail' ? key === 'noPriorTies' ? 'no (confirmed)' : 'not eligible' : fact.confidence}</strong>
      {'countries' in fact && <p>Eligible nationalities: {countryNames(fact.countries) || 'All nationalities'}</p>}
      {'rule' in fact && <p>{fact.rule}</p>}
      {'steps' in fact && fact.steps.map(({ name, presence }, i) => <p key={i}>{name}: {presence === 'remote' ? 'remote' : 'in person in ' + countryNames(presence, ' or ')}</p>)}
      {key === 'noDeparture' && <>
        {'terms' in fact && <p>{departureTerms[fact.terms]}</p>}
        <p>Check immigration rules, employment conditions and work rights separately.</p>
      </>}
      {'assumption' in fact && <p>Assumption: {fact.assumption}</p>}
      {'gap' in fact && fact.gap && <p>Still to check: {fact.gap}</p>}
      {fact.sources && <Sources sources={fact.sources}/>}
    </div>)}
  </section>;
}

function Sources({ sources }: { sources: { url: string; checkedAt: string }[] }) {
  return sources.map(({ url, checkedAt }, i) => <a key={i} className="block text-primary underline underline-offset-4" href={url} target="_blank" rel="noopener noreferrer">{new URL(url).hostname} · checked {checkedAt}</a>);
}
