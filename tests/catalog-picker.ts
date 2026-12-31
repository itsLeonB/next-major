import type { Page } from '@playwright/test';
import { chooseOption, closePicker } from './helpers/select';

// Use visible labels so tests exercise the same choices as students.
export async function chooseCatalogOption(page: Page, label: string, name: string) {
  const control = page.getByRole('combobox', { name: label, exact: true });
  const clearLabels: Record<string, string> = {
    'Apply from': 'application countries',
    'Subject or group': 'subjects',
    'Teaching language': 'teaching languages',
  };
  const clearLabel = clearLabels[label];
  if (clearLabel) {
    const clear = page.getByRole('button', { name: 'Clear ' + clearLabel, exact: true });
    if (await clear.count()) await clear.click();
    await control.fill(name);
  }
  await chooseOption(control, name);
  if (clearLabel) await closePicker(control);
}
