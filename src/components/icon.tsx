import type { ReactNode } from 'react';
const paths = {
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <ellipse cx="12" cy="12" rx="4" ry="9" />
      <path d="M3 12h18M5 7h14M5 17h14" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m16 16 5 5" />
    </>
  ),
  filter: (
    <>
      <path d="M4 6h16M4 12h16M4 18h16" />
      <circle cx="9" cy="6" r="2" fill="white" />
      <circle cx="15" cy="12" r="2" fill="white" />
      <circle cx="8" cy="18" r="2" fill="white" />
    </>
  ),
  route: (
    <>
      <circle cx="6" cy="5" r="2" />
      <circle cx="18" cy="19" r="2" />
      <path d="M6 7v4a4 4 0 0 0 4 4h4a4 4 0 0 0 4-4 4 4 0 0 0-4-4h-1M18 17v-3" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m16 8-2.5 5.5L8 16l2.5-5.5L16 8Z" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M7 2v6m10-6v6M3 11h18m-13 4h2m4 0h2m-8 3h2" />
    </>
  ),
  folder: (
    <>
      <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3V7Z" />
      <path d="M3 10h18" />
    </>
  ),
  coffee: (
    <path d="M3 8h13v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8Zm13 0h3a3 3 0 0 1 0 6h-3M6 2v3m4-3v3m4-3v3" />
  ),
  bowl: (
    <path d="M3 12h18a9 9 0 0 1-18 0Zm2 9h14M6 3c-2 3 2 3 0 6m6-6c-2 3 2 3 0 6m6-6c-2 3 2 3 0 6" />
  ),
  meal: (
    <>
      <circle cx="12" cy="13" r="7" />
      <path d="M2 3v7m-2-7v5a2 2 0 0 0 4 0V3M2 10v12M22 3v19m0-19c-3 2-3 7 0 8" />
    </>
  ),
  settings: (
    <>
      <path
        d="m9 3-.7 3-2.6 1.5L3 7l-1 3 2.3 2-0.1 3L2 17l2 3 3-1 2 1.3 1 2.7h4l1-2.7 2-1.3 3 1 2-3-2.2-2 .1-3L22 10l-1-3-2.7.5L15.7 6 15 3H9Z"
        transform="translate(1 0) scale(.92)"
      />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  shield: (
    <>
      <path d="m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6l9-4Z" />
      <path d="m8 12 3 3 5-6" />
    </>
  ),
  download: <path d="M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5" />,
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 2-2.5 2-2.5 4m0 3h.01" />
    </>
  ),
  heart: (
    <path d="M20.8 4.7a5.5 5.5 0 0 0-7.8 0L12 5.8l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.5a5.5 5.5 0 0 0 0-7.8Z" />
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
    </>
  ),
  passport: (
    <>
      <rect x="4" y="2" width="16" height="20" rx="2" />
      <circle cx="12" cy="10" r="4" />
      <path d="M8 10h8m-4-4v8m-3 4h6" />
    </>
  ),
  mail: (
    <>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m2 5 10 8L22 5" />
    </>
  ),
  sprout: (
    <path d="M12 21v-9M12 13C5 14 3 10 3 5c6 0 9 3 9 8ZM12 17c0-7 3-10 9-10 0 6-3 10-9 10Z" />
  ),
  book: <path d="M12 5C8 2 4 3 2 4v15c3-1 6-1 10 1 4-2 7-2 10-1V4c-2-1-6-2-10 1Zm0 0v15" />,
  document: <path d="M14 2H5v20h14V7l-5-5Zm0 0v6h5M8 12h8m-8 4h8" />,
  bookmark: <path d="M6 3h12v18l-6-4-6 4V3Z" />,
  flag: <path d="M5 22V3m0 0c5-4 9 4 14 0v10c-5 4-9-4-14 0" />,
  archive: <path d="M4 8h16v13H4V8Zm-1-5h18v5H3V3Zm6 9h6" />,
  check: <path d="m5 12 4 4L19 6" />,
  sparkles: (
    <path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3ZM20 2v4m-2-2h4" />
  ),
  school: <path d="m2 8 10-5 10 5-10 5L2 8Zm4 3v7c4 3 8 3 12 0v-7M22 8v8" />,
  location: (
    <>
      <path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  close: <path d="m6 6 12 12M6 18 18 6" />,
  plus: <path d="M12 4v16M4 12h16" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6m0-10h.01" />
    </>
  ),
  compare: <path d="M8 3v18m8-18v18M3 7h10m-10 10h10M12 11h9M12 6h9M12 17h9" />,
  up: <path d="M12 19V5m-6 6 6-6 6 6" />,
  external: (
    <path d="M14 3h7v7m0-7L11 13M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5" />
  ),
} satisfies Record<string, ReactNode>;
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      className="icon size-5 shrink-0 [stroke-width:1.8]"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
