/** Up-right for a gain, down-right for a loss. */
export function Arrow({ up }: { up: boolean }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden className={`mr-[0.35em] inline size-[0.75em] align-[-0.02em] ${up ? '' : 'rotate-90'}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 9.5l7-7M4 2.5h5.5v5.5" />
    </svg>
  )
}
