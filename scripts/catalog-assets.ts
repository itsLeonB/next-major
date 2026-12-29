import { assetName } from '../src/features/catalog/source';
import logos from '../assets/logos_embedded.json' with { type: 'json' };

const extensions: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
};
export function staticLogo(name: string, registry: Record<string, { data_uri: string }> = logos) {
  assetName.parse(name);
  const logo = Object.hasOwn(registry, name) ? registry[name] : undefined;
  if (!logo) throw new Error(`Missing static logo: ${name}`);
  const match = /^data:(image\/[a-z+]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(logo.data_uri);
  const extension = match && extensions[match[1]!];
  if (!match || !extension) throw new Error(`Unsupported logo: ${name}`);
  const bytes = Buffer.from(match[2]!, 'base64');
  if (
    extension === 'svg' &&
    /<\s*(script|foreignObject)|\bon\w+\s*=|(?:href|src)\s*=\s*["']\s*(?!#|data:image\/(?:png|jpeg|webp);base64,)/i.test(
      bytes.toString(),
    )
  )
    throw new Error(`Unsafe SVG logo: ${name}`);
  const hasExtension =
    name.endsWith('.' + extension) || (extension === 'jpg' && name.endsWith('.jpeg'));
  return { path: '/assets/logos/' + name + (hasExtension ? '' : '.' + extension), bytes };
}
