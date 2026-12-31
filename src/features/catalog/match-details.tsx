import { FundingDetails } from './funding-details';
import { FindingSources as Sources } from './verification-sources';
import type { CatalogEvidence, OptionSummary, StudyOption } from './yaml-source';
import type { StudyMatch } from './study-match';
import { departureTerms } from './departure';
import { countryNames } from './country-names';
import { StudyTerms } from './catalog-display';

const labels = {
  noDeparture: 'Scholarship departure terms',
  nationality: 'Indonesian citizenship',
  attendance: 'Required steps',
  residence: 'Residence rules',
  noPriorTies: 'No required prior foreign ties',
  studyMode: 'Master’s study',
  degreeProgramId: 'Degree program',
  degreeLevel: 'Degree level',
  destinationCountry: 'Destination',
  subject: 'Subject',
  teachingLanguage: 'Teaching language',
};

export function MatchDetails({
  match,
  catalog,
  options,
}: {
  match?: StudyMatch;
  catalog: CatalogEvidence;
  options?: OptionSummary[];
}) {
  return catalog.studyOptions?.map((option) => {
    if (
      match
        ? option.id !== match.id
        : !(option.findings?.fullFunding ?? catalog.sharedFindings?.fullFunding)
    )
      return null;
    const summary = match ?? options?.find((item) => item.id === option.id);
    return (
      summary && (
        <OptionDetails
          key={option.id}
          summary={summary}
          option={option}
          catalog={catalog}
          label={match?.label ?? 'Funding Assessment'}
        />
      )
    );
  });
}

function OptionDetails({
  option,
  catalog,
  label,
  summary,
}: {
  option: StudyOption;
  summary: OptionSummary;
  catalog: CatalogEvidence;
  label: string;
}) {
  const round = catalog.rounds?.find((item) => item.id === option.roundId);
  const route = round?.routes?.find((item) => item.id === option.routeId);
  const { fullFunding, ...findings } = { ...catalog.sharedFindings, ...option.findings };
  return (
    <section aria-label={label} className="my-5 grid gap-2 text-[15px] wrap-anywhere">
      <h3 className="text-[17px] font-bold">{label}</h3>
      <StudyTerms option={summary} />
      {round && <p>{[round.name, route?.name].filter(Boolean).join(' · ')}</p>}
      {option.pastTerms && (
        <div>
          <strong>{option.pastTerms.year} terms · No new application confirmed</strong>
          <p>Assumption: {option.pastTerms.assumption}</p>
          <p>Still to check: {option.pastTerms.gap}</p>
          <Sources sources={option.pastTerms.sources} />
        </div>
      )}
      {fullFunding && (
        <div>
          <FundingDetails fact={fullFunding} />
          {'assumption' in fullFunding && <p>Assumption: {fullFunding.assumption}</p>}
          {'gap' in fullFunding && fullFunding.gap && <p>Still to check: {fullFunding.gap}</p>}
          {fullFunding.sources && <Sources sources={fullFunding.sources} />}
        </div>
      )}
      {Object.entries(findings)
        .filter(([key]) => key !== 'teachingLanguage')
        .map(([key, fact]) => (
          <div key={key}>
            <strong>
              {labels[key as keyof typeof labels]}:{' '}
              {key !== 'noDeparture' && 'result' in fact && fact.result === 'fail'
                ? key === 'noPriorTies'
                  ? 'no (confirmed)'
                  : 'not eligible'
                : fact.confidence}
            </strong>
            {'countries' in fact && (
              <p>Eligible nationalities: {countryNames(fact.countries) || 'All nationalities'}</p>
            )}
            {'rule' in fact && <p>{fact.rule}</p>}
            {'steps' in fact &&
              fact.steps.map(({ name, presence }, i) => (
                <p key={i}>
                  {name}:{' '}
                  {presence === 'remote'
                    ? 'remote'
                    : 'in person in ' + countryNames(presence, ' or ')}
                </p>
              ))}
            {key === 'noDeparture' && (
              <>
                {'terms' in fact && <p>{departureTerms[fact.terms]}</p>}
                <p>Check immigration rules, employment conditions and work rights separately.</p>
              </>
            )}
            {'assumption' in fact && <p>Assumption: {fact.assumption}</p>}
            {'gap' in fact && fact.gap && <p>Still to check: {fact.gap}</p>}
            {fact.sources && <Sources sources={fact.sources} />}
          </div>
        ))}
    </section>
  );
}
