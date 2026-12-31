import type { Locator } from '@playwright/test';

export async function chooseOption(control: Locator, name: string) {
  await control.click();
  await control.page().getByRole('option', { name, exact: true }).click();
}

export async function closePicker(control: Locator) {
  if ((await control.getAttribute('aria-expanded')) === 'true') await control.press('Escape');
}
