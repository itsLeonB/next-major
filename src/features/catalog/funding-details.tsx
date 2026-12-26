import { useQuery } from '@tanstack/react-query';
import { programQuery } from './catalog.queries';
import type { StudyOption } from './yaml-source';

type Fact = NonNullable<NonNullable<StudyOption['findings']>['fullFunding']>;
const number = new Intl.NumberFormat('en-GB');

function CourseName({ id }: { id: string }) {
  const course = useQuery(programQuery(id));
  return <p>{course.data?.name ?? id}</p>;
}

export function FundingDetails({ fact, option }: { fact: Fact; option: StudyOption }) {
  const verdict = fact.confidence === 'assumed' ? 'supported estimate' :
    'result' in fact && fact.result === 'fail' ? 'documented shortfall' : fact.confidence;
  const a = 'assessment' in fact && fact.assessment;
  return <div>
    <strong>Full Funding: {verdict}</strong>
    {option.degreeProgramId && <CourseName id={option.degreeProgramId}/>}
    {a && <>
      <p>{a.place} · {a.period} · {a.currency}</p>
      <p>Stipend: {number.format(a.stipend)} · Tuition waiver: {number.format(a.tuitionWaiver)}</p>
      <p>Tuition: {number.format(a.tuition)} · Mandatory fees: {number.format(a.mandatoryFees)} · Taxes: {number.format(a.taxes)}</p>
      <p>Housing: {number.format(a.housing)} · Living costs excluding housing: {number.format(a.livingExcludingHousing)}</p>
      <p>Limits: {a.limits}</p>
    </>}
  </div>;
}
