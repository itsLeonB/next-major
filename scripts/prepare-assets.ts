import { cp, mkdir, writeFile } from 'node:fs/promises';
import logos from '../assets/logos_embedded.json' with { type: 'json' };

await mkdir('public/assets/logos', { recursive: true });
for (const name of ['brand.svg', 'brand-favicon.svg', 'journey-hero-v14.webp', 'majo-v12', 'majo-v14', 'countries']) {
  await cp('assets/' + name, 'public/assets/' + name, { recursive: true });
}
const uri = logos['mext.png'].data_uri;
await writeFile('public/assets/logos/mext.png', Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64'));
