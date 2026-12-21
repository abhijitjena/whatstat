export function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={className}
      aria-hidden="true"
      role="presentation"
      focusable="false"
    >
      <path
        d="M20 3C10.6 3 3 10 3 18.7c0 4.7 2.4 8.9 6.2 11.8L7.7 37l7.3-3.4c1.6.4 3.3.6 5 .6 9.4 0 17-7 17-15.6C37 10 29.4 3 20 3Z"
        fill="var(--color-ember)"
      />
      <path
        d="M20 3C29.4 3 37 10 37 18.7c0 8.6-7.6 15.6-17 15.6V3Z"
        fill="var(--color-magenta)"
        opacity="0.85"
      />
      <rect x="12.8" y="18.5" width="3.2" height="8" rx="1.6" fill="var(--color-deep)" />
      <rect x="18.4" y="12.5" width="3.2" height="14" rx="1.6" fill="var(--color-deep)" />
      <rect x="24" y="15.5" width="3.2" height="11" rx="1.6" fill="var(--color-deep)" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="font-display text-[1.375rem] leading-none tracking-[-0.02em] text-ink">
      Whatstat
    </span>
  );
}
