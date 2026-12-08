/* Ikon garis 24×24 (stroke mengikuti warna teks) */
const PATHS = {
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  down: <path d="M12 5v14M6 13l6 6 6-6" />,
  calc: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2.5" />
      <path d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 15.5h.01M12 15.5h.01M15.5 15.5v2.5M8.5 18.5h.01M12 18.5h.01" />
    </>
  ),
  download: <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />,
  chat: (
    <>
      <path d="M4 20l1.3-3.9A8.5 8.5 0 1 1 8 19.3z" />
      <path d="M9 10.5c.3 1.8 2.3 3.8 4.3 4.3l1.2-1.2 1.8.8" />
    </>
  ),
  rotate: (
    <>
      <path d="M3.5 12a8.5 8.5 0 0 1 14.6-5.9L20 8" />
      <path d="M20 3.5V8h-4.5" />
      <path d="M20.5 12a8.5 8.5 0 0 1-14.6 5.9L4 16" />
      <path d="M4 20.5V16h4.5" />
    </>
  ),
  lid: (
    <>
      <path d="M6 12.5h12l-1.2 7.6a1 1 0 0 1-1 .9H8.2a1 1 0 0 1-1-.9z" />
      <path d="M5 8.6 18.6 5" />
      <path d="M10.3 7.2 9.9 5.6l3.4-.9.4 1.6" />
    </>
  ),
  ruler: (
    <>
      <path d="M3.5 15.5 15.5 3.5l5 5-12 12z" />
      <path d="M7.5 11.5l2 2M10.5 8.5l1.5 1.5M13.5 5.5l2 2M6 14.5 7.3 15.8" />
    </>
  ),
  trash: <path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  chev: <path d="M6 9l6 6 6-6" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  wall: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="1.5" />
      <path d="M3 9.7h18M3 14.3h18M9 5v4.7M15 9.7v4.6M9 14.3V19" />
    </>
  ),
  drop: <path d="M12 3.5s5.8 6.3 5.8 10.6A5.8 5.8 0 0 1 6.2 14.1C6.2 9.8 12 3.5 12 3.5z" />,
  roller: (
    <>
      <rect x="3" y="4" width="14" height="6" rx="1.8" />
      <path d="M17 7h3v5.5h-8V16" />
      <rect x="10.5" y="16" width="3" height="5" rx="1" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  )
};

export default function Icon({ name, className = 'size-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={`flex-none ${className}`}
    >
      {PATHS[name]}
    </svg>
  );
}
