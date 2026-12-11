/**
 * The logo in the header, drawn inline so parts of it can move (globals.css, "The capy"). On
 * its own: the ear flicks now and then and the half-shut eye closes in a slow blink. And three
 * set pieces with the coin (capy-motion.tsx): it drops onto the head when the page loads, is
 * tossed and caught when the period is changed, and hops when a dragged card is let go. Each
 * time it lands, the head dips and the eye blinks once. Otherwise it stays still: a capybara
 * sits motionless with things on its head.
 *
 * `data-capy="drop"` is in the markup so the drop needs no script: it starts with the first
 * paint, and the coin is never seen sitting there first.
 *
 * The favicon (app/icon.svg) is this capy redrawn for 16px, on a tile; it uses the same head
 * and ear outlines, so change them in both. The ids are prefixed: inline, they are ids of the
 * whole page.
 * `overflow-visible`: the drawing reaches the bottom of its box, and the dip goes 6 units further.
 */
export function Capy({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden data-capy-root="" data-capy="drop" className={`overflow-visible ${className ?? ''}`}>
      <defs>
        <linearGradient id="capy-g" gradientUnits="userSpaceOnUse" x1="186" y1="50" x2="34" y2="184">
          <stop offset="0" stopColor="#8ff5dc" />
          <stop offset="0.24" stopColor="#3fd4f0" />
          <stop offset="0.52" stopColor="#3f86ff" />
          <stop offset="0.8" stopColor="#4046d8" />
          <stop offset="1" stopColor="#2a2a9c" />
        </linearGradient>
        <radialGradient id="capy-shine" gradientUnits="userSpaceOnUse" cx="150" cy="72" r="78">
          <stop offset="0" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="capy-shade" gradientUnits="userSpaceOnUse" cx="64" cy="196" r="110">
          <stop offset="0" stopColor="#0a1048" stopOpacity="0.5" />
          <stop offset="1" stopColor="#0a1048" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="capy-eye" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#1c2a8a" />
          <stop offset="1" stopColor="#060a2a" />
        </radialGradient>
        {/* Tall blunt muzzle, flat crown, and a thick neck that swings down and back in one lobe. */}
        <path id="capy-head" d="M22 158C18 120 30 88 56 70C82 52 130 40 164 46C188 50 198 72 198 100C198 132 184 152 158 158C146 161 138 166 130 172C114 184 100 197 72 197C44 197 24 182 22 158Z" />
        <clipPath id="capy-coin-in">
          <circle cx="120" cy="24.5" r="23" />
        </clipPath>
        <clipPath id="capy-in">
          <use href="#capy-head" />
        </clipPath>
        {/* What the heavy upper lid leaves open: everything under a line across the top third
            of the eye, tipped up towards the nose (tipped down, it is a frown). The eye is cut
            to this. No lid is painted: the head shows above the line. */}
        <clipPath id="capy-open">
          <rect x="78" y="77" width="60" height="40" transform="rotate(-8 108 84)" />
        </clipPath>
      </defs>
      {/* Everything, so the whole head can dip when the coin lands on it. */}
      <g className="capy-body">
        {/* Ear, behind the head. Two groups, one inside the other: each flicks on its own clock,
            and the two clocks drifting past each other is what makes the timing uneven. */}
        <g className="capy-ear-a">
          <g className="capy-ear-b">
            <path d="M46 80C37 61 44 43 58 41C72 39 81 52 78 69Z" fill="url(#capy-g)" />
            <path d="M53 75C48 63 51 51 59 50C67 49 72 58 70 67Z" fill="#0a1048" opacity="0.35" />
          </g>
        </g>
        <use href="#capy-head" fill="url(#capy-g)" />
        <use href="#capy-head" fill="url(#capy-shade)" />
        <use href="#capy-head" fill="url(#capy-shine)" />
        <g clipPath="url(#capy-in)">
          <path d="M206 118c-18 15-46 18-72 9-10 9-13 22-11 50h83z" fill="#fff" opacity="0.18" />
          <path d="M200 120c-14 12-40 15-64 7" fill="none" stroke="#0a1048" strokeOpacity="0.65" strokeWidth="7.5" strokeLinecap="round" />
          {/* The coin's shadow on the skull: what makes it sit there, not hover. */}
          <ellipse className="capy-shadow" cx="120" cy="49.5" rx="16" ry="3.6" fill="#0a1048" opacity="0.3" />
        </g>
        {/* The eye: big enough to be seen at the size the header shows it (40px, a fifth of
            these units). A blink squashes this group down onto the eye's bottom edge, so the
            lid's line comes down and a dark sliver is left: the closed eye. */}
        <g className="capy-eye">
          <g clipPath="url(#capy-open)">
            <ellipse cx="108" cy="84" rx="14" ry="17.5" transform="rotate(-8 108 84)" fill="url(#capy-eye)" />
          </g>
          <ellipse cx="103" cy="88.5" rx="4" ry="4.8" fill="#fff" opacity="0.45" />
          <path d="M94 77h29" transform="rotate(-8 108 84)" fill="none" stroke="#0a1048" strokeOpacity="0.7" strokeWidth="4.5" strokeLinecap="round" />
        </g>
        <ellipse cx="180" cy="73" rx="4.6" ry="6.8" transform="rotate(18 180 73)" fill="#0a1048" opacity="0.65" />
        <g className="capy-coin">
          <circle cx="120" cy="24.5" r="23" fill="#f1d894" />
          <circle cx="120" cy="24.5" r="21.2" fill="none" stroke="#d2a24c" strokeOpacity="0.85" strokeWidth="3.6" />
          <circle cx="120" cy="24.5" r="11.5" fill="none" stroke="#d2a24c" strokeOpacity="0.5" strokeWidth="2.8" />
          {/* The coin becomes the coin found by search, while one is shown above the list:
              its logo, laid over the gold one (CapyCoin in capy-motion.tsx gives it its
              picture and shows it). At the header's size it is 9px across: its colour and
              a hint of its mark. */}
          <image data-capy-logo="" clipPath="url(#capy-coin-in)" x="97" y="1.5" width="46" height="46" preserveAspectRatio="xMidYMid slice" style={{ display: 'none' }} />
        </g>
      </g>
    </svg>
  )
}
