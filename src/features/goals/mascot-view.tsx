import { useId } from 'react';
import { majoSVG, type MascotPose } from './mascot';

export function Mascot({ pose }: { pose: MascotPose }) {
  const id = useId();
  // Only the trusted, ported generator supplies markup; no Student text enters the SVG.
  return (
    <span
      aria-hidden="true"
      className="block [&>svg]:block [&>svg]:h-auto [&>svg]:w-full [&>svg]:overflow-visible"
      dangerouslySetInnerHTML={{ __html: majoSVG(pose, id) }}
    />
  );
}
