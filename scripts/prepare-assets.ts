import { cp, mkdir, writeFile } from 'node:fs/promises';
import logos from '../assets/logos_embedded.json' with { type: 'json' };
import { staticLogo } from './catalog-assets';

await mkdir('public/assets/logos', { recursive: true });
for (const name of ['brand.svg', 'brand-favicon.svg', 'journey-hero-v14.webp', 'majo-v12', 'majo-v14', 'countries', 'discovery']) {
  await cp('assets/' + name, 'public/assets/' + name, { recursive: true });
}
for (const name of Object.keys(logos)) {
  const logo = staticLogo(name);
  await writeFile('public' + logo.path, logo.bytes);
}
