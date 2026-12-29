import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import logos from '../assets/logos_embedded.json' with { type: 'json' };
import support from '../assets/support.json' with { type: 'json' };
import { staticLogo } from './catalog-assets';
import { buildCatalog, replacePublication } from './build-catalog';

await buildCatalog();

await mkdir('public/assets/logos', { recursive: true });
for (const name of [
  'brand.svg',
  'brand-favicon.svg',
  'journey-hero-v14.webp',
  'majo-v12',
  'majo-v14',
  'qris-demo.svg',
  'countries',
  'discovery',
]) {
  await cp('assets/' + name, 'public/assets/' + name, { recursive: true });
}
for (const type of ['png', 'jpeg', 'webp'])
  await rm(`public/assets/support-qris.${type}`, { force: true });
const qris = /^data:image\/(png|jpeg|webp);base64,(.*)$/s.exec(support.qrisImage);
if (qris && support.recipientName)
  await writeFile(`public/assets/support-qris.${qris[1]}`, Buffer.from(qris[2]!, 'base64'));
for (const name of Object.keys(logos)) {
  const logo = staticLogo(name);
  await writeFile('public' + logo.path, logo.bytes);
}

const staging = await mkdtemp('public/assets/catalog-');
try {
  await cp('assets/catalog/generated', staging, { recursive: true });
  await replacePublication(staging, 'public/assets/catalog');
} finally {
  await rm(staging, { recursive: true, force: true });
}
