/**
 * The logo in the header, drawn inline so parts of it can move (globals.css, "The capy"): the
 * ear flicks now and then, the heavy eyelid closes in a slow blink, and when a dragged card
 * is let go the coin hops, and on its landing the head dips and the eye blinks once.
 * Everything else stays still: a capybara sits motionless with things on its head.
 *
 * The same drawing as app/icon.svg, which stays a file because it is also the favicon. Change
 * one, change the other. The ids are prefixed: inline, they are ids of the whole page.
 * `overflow-visible`: the drawing reaches the bottom of its box, and the dip goes 6 units past.
 */
export function Capy({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden className={`overflow-visible ${className ?? ''}`}>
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
        {/* A bust: tall blunt muzzle, flat crown, a neck as thick as the head. */}
        <path id="capy-head" d="M58 194C34 194 20 178 20 152C20 116 30 88 56 70C82 52 130 40 164 46C188 50 198 72 198 100C198 132 184 152 158 158C142 162 134 166 130 176C126 188 114 194 98 194Z" />
        <clipPath id="capy-in">
          <use href="#capy-head" />
        </clipPath>
        {/* The eye's own outline, a hair larger, so the lid covers the eye's soft edge too. */}
        <clipPath id="capy-lidclip">
          <ellipse cx="108" cy="82" rx="8.2" ry="10.2" transform="rotate(-8 108 82)" />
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
          <path d="M206 120c-16 13-40 15-58 8-10 9-14 22-12 48h76z" fill="#fff" opacity="0.18" />
          <path d="M200 122c-12 10-32 12-50 6" fill="none" stroke="#0a1048" strokeOpacity="0.55" strokeWidth="4" strokeLinecap="round" />
          {/* The coin's shadow on the skull: what makes it sit there, not hover. */}
          <ellipse className="capy-shadow" cx="120" cy="49" rx="9" ry="2.5" fill="#0a1048" opacity="0.3" />
        </g>
        <ellipse cx="108" cy="82" rx="7.5" ry="9.5" transform="rotate(-8 108 82)" fill="url(#capy-eye)" />
        {/* The glint sits low, in the part of the eye the lid leaves open. */}
        <ellipse cx="105.2" cy="84" rx="2.2" ry="2.6" fill="#fff" opacity="0.4" />
        {/* The upper lid, down over the top third of the eye: half asleep. It is the head's own
            paint again (same gradients), cut to the eye's outline, with a dark line along its edge:
            no darker than the skin, or it reads as a patch. The line tips up towards the nose
            (the rotate): tipped down, it is a frown. A blink slides the lid down 9 units and
            stops short of the bottom: the line and the sliver of eye left under it are the closed
            eye. All the way down, the eye just vanished. */}
        <g clipPath="url(#capy-lidclip)">
          <g transform="rotate(-8 108 82)">
            <g className="capy-lid">
              <rect x="92" y="54" width="32" height="25.5" fill="url(#capy-g)" />
              <rect x="92" y="54" width="32" height="25.5" fill="url(#capy-shine)" />
              <path d="M92 79.5h32" stroke="#0a1048" strokeOpacity="0.6" strokeWidth="2.2" />
            </g>
          </g>
        </g>
        <ellipse cx="180" cy="72" rx="3.2" ry="5" transform="rotate(18 180 72)" fill="#0a1048" opacity="0.6" />
        <g className="capy-coin">
          <circle cx="120" cy="35.5" r="12" fill="#f1d894" />
          <circle cx="120" cy="35.5" r="11" fill="none" stroke="#d2a24c" strokeOpacity="0.8" strokeWidth="2" />
          <circle cx="120" cy="35.5" r="6" fill="none" stroke="#d2a24c" strokeOpacity="0.45" strokeWidth="1.5" />
        </g>
      </g>
    </svg>
  )
}
