/** One breath between two marks. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" strokeWidth="7" aria-hidden="true">
      <path d="M9,10V54M55,10V54" stroke="var(--ink)" />
      <path d="M17,50C25,50 24,16 32,16C40,16 39,50 47,50" stroke="var(--hand)" strokeLinecap="round" />
    </svg>
  );
}
