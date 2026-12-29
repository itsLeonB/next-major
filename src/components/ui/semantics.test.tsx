import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { Alert } from './alert';
import { RewardFeedback } from '../../features/plans/reward-feedback';
import { Card, CardTitle } from './card';
import { Field } from './field';
import { Label } from './label';

test('cards use native article semantics without changing their heading', () => {
  const html = renderToStaticMarkup(
    <Card as="article">
      <CardTitle>My plan</CardTitle>
    </Card>,
  );
  expect(html).toStartWith('<article ');
  expect(html).toContain('<h2 ');
  expect(html).toContain('>My plan</h2>');
  expect(html).not.toContain('role="article"');
});

test('status alerts use output while errors keep their alert role', () => {
  const html = renderToStaticMarkup(<RewardFeedback message="Saved" gained={0} />);
  expect(html).toStartWith('<output ');
  expect(html).not.toContain('role="alert"');
  expect(renderToStaticMarkup(<Alert>Try again</Alert>)).toContain('role="alert"');
});

test('fieldsets preserve label text and its control link', () => {
  const html = renderToStaticMarkup(
    <Field>
      <Label htmlFor="notes">Notes</Label>
      <input id="notes" />
    </Field>,
  );
  expect(html).toStartWith('<fieldset ');
  expect(html).toContain('for="notes"');
  expect(html).toContain('>Notes</label>');
  expect(html).toContain('id="notes"');
});
