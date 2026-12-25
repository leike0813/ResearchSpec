export function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" fill="var(--brand-bg)" />
      <path d="M7 8h10M7 12h7M7 16h5" stroke="var(--brand-fg)" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="16.5" cy="15.5" r="2.2" fill="var(--brand-dot)" />
    </svg>
  );
}
