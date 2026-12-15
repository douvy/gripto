/**
 * The logo in the header, drawn inline so parts of it can move (globals.css, "The capy"). On
 * its own: the ear flicks now and then and the half-shut eye closes in a slow blink. And three
 * set pieces with the coin (capy-motion.tsx): it drops onto the head when the page loads, is
 * tossed and caught when the period is changed, and hops when a dragged card is let go. Each
 * time it lands, the head dips and the eye blinks once. Otherwise it stays still: a capybara
 * sits motionless with things on its head.
 *
 * `data-capy="drop"` is in the markup so the drop needs no script: it starts with the first
 * paint, and the coin is never seen sitting there first. Not with `drop` false: the capy of a
 * page that is not there is out of sight when the page loads, and has its coin (lost.tsx).
 *
 * The favicon (app/icon.svg) is this drawing, still, and the home-screen icon
 * (app/apple-icon.png) is the same drawing, paler, on a red, gold and green tile. Change the drawing here and it changes in
 * neither: redo both. The ids are prefixed: inline, they are ids of the whole page.
 * `overflow-visible`: the drawing reaches past the bottom of its box, and the dip goes further.
 */
export function Capy({ className, drop = true }: { className?: string; drop?: boolean }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden data-capy-root="" data-capy={drop ? 'drop' : undefined} className={`overflow-visible ${className ?? ''}`}>
      <defs>
        {/* Not one colour but a run of them, hot at the nose and cooling down the neck: orange,
            red, a wide band of brown, old gold, matcha green at the foot of the neck. The blurred patches in the head (below) break
            the straight run up, so it reads as a blend and not as stripes. */}
        <linearGradient id="capy-g" gradientUnits="userSpaceOnUse" x1="190" y1="50" x2="75" y2="195">
          <stop offset="0" stopColor="#ff7a2e" />
          <stop offset="0.16" stopColor="#ee4423" />
          <stop offset="0.32" stopColor="#b25224" />
          <stop offset="0.48" stopColor="#96552b" />
          <stop offset="0.66" stopColor="#9b6030" />
          <stop offset="0.82" stopColor="#aa8429" />
          <stop offset="1" stopColor="#a3e635" />
        </linearGradient>
        {/* The front plane of the snout: a darker face with an edge of its own. */}
        <linearGradient id="capy-snout" gradientUnits="userSpaceOnUse" x1="196" y1="48" x2="190" y2="150">
          <stop offset="0" stopColor="#d8452a" />
          <stop offset="0.5" stopColor="#a82e1a" />
          <stop offset="1" stopColor="#6e1c10" />
        </linearGradient>
        <linearGradient id="capy-coin-edge" gradientUnits="userSpaceOnUse" x1="112" y1="16" x2="112" y2="47">
          <stop offset="0" stopColor="#c3cad6" />
          <stop offset="0.45" stopColor="#838c9b" />
          <stop offset="1" stopColor="#59616f" />
        </linearGradient>
        <linearGradient id="capy-coin-face" gradientUnits="userSpaceOnUse" x1="130" y1="18" x2="112" y2="46">
          <stop offset="0" stopColor="#f6f8fc" />
          <stop offset="0.5" stopColor="#d9dfe9" />
          <stop offset="1" stopColor="#b0b9c8" />
        </linearGradient>
        {/* The coin's light on the forehead under it. */}
        <radialGradient id="capy-bounce" gradientUnits="userSpaceOnUse" cx="118" cy="46" r="34">
          <stop offset="0" stopColor="#fff1dc" />
          <stop offset="1" stopColor="#fff1dc" stopOpacity="0" />
        </radialGradient>
        {/* A thin pale yellow line inside the lower left edge, under the neck and chin and up the back
            of the head, and a soft light inside the upper right, along the crown: a sculpted
            form. */}
        <filter id="capy-vol" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="1.6" result="b1" />
          <feOffset in="b1" dx="1.6" dy="-2.6" result="o" />
          <feComposite in="SourceAlpha" in2="o" operator="out" result="edge" />
          <feFlood floodColor="#ffeeb0" floodOpacity="0.75" />
          <feComposite in2="edge" operator="in" result="rimIn" />
          <feGaussianBlur in="SourceAlpha" stdDeviation="5" result="b" />
          <feOffset in="b" dx="-4" dy="5" result="o2" />
          <feComposite in="SourceAlpha" in2="o2" operator="out" result="edge2" />
          <feFlood floodColor="#ffd9a8" floodOpacity="0.4" />
          <feComposite in2="edge2" operator="in" result="lightIn" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="lightIn" />
            <feMergeNode in="rimIn" />
          </feMerge>
        </filter>
        <filter id="capy-soft14" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
        <filter id="capy-soft8" x="-40%" y="-80%" width="180%" height="260%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
        {/* A long flat-topped head with a blunt muzzle, a nose bridge that bulges a little, a
            chin that tucks back, and a short neck. */}
        <path id="capy-head" d="M44 104C44 80 62 63 94 56C122 47 150 40 172 42C190 43 200 56 201 76C203 98 203 116 200 131C198 147 186 160 160 160C142 160 124 156 112 157C106 166 106 178 102 187C98 196 84 199 70 197C54 195 50 184 53 172C56 158 51 144 47 130C45 122 44 112 44 104Z" />
        <clipPath id="capy-in">
          <use href="#capy-head" />
        </clipPath>
        {/* The mouth is cut out of the head, not drawn on it: the ink behind shows through. */}
        <mask id="capy-mouth" maskUnits="userSpaceOnUse" x="0" y="0" width="220" height="220">
          <rect width="220" height="220" fill="#fff" />
          <path d="M212 137C203 144 191 145 180 139Q175.5 137 176.5 142C179 151 194 155 211 154Z" fill="#000" stroke="#000" strokeWidth="2.5" strokeLinejoin="round" />
        </mask>
        {/* What the heavy upper lid leaves open: the lower part of the eye's oval. */}
        <clipPath id="capy-open">
          <rect x="86" y="82.4" width="38" height="22" transform="rotate(7 104 84)" />
        </clipPath>
        <clipPath id="capy-coin-in">
          <ellipse cx="121.2" cy="31.2" rx="12.4" ry="15.4" />
        </clipPath>
      </defs>
      {/* Everything, so the whole head can dip when the coin lands on it. */}
      <g className="capy-body">
        {/* The head, tipped back 14 degrees and set in the box. The parts inside move in the
            head's own coordinates (the pivots in globals.css are in these). */}
        <g transform="translate(100 112) rotate(-14) scale(1.12) translate(-121 -112)">
          {/* The ink: a very dark brown, not black. Behind the head, it is the inside of the mouth. */}
          <use href="#capy-head" fill="#1a0906" />
          <g filter="url(#capy-vol)" mask="url(#capy-mouth)" fill="url(#capy-g)">
            {/* Ear. Two groups, one inside the other: each flicks on its own clock, and the
                two clocks drifting past each other is what makes the timing uneven. */}
            <g className="capy-ear-a">
              <g className="capy-ear-b">
                <ellipse cx="70" cy="57" rx="9.5" ry="13" transform="rotate(-16 70 57)" />
              </g>
            </g>
            <use href="#capy-head" />
          </g>
          <ellipse cx="69.5" cy="58.5" rx="4.6" ry="7" transform="rotate(-16 69.5 58.5)" fill="#5a1c0e" />
          <g mask="url(#capy-mouth)">
            <g clipPath="url(#capy-in)">
              {/* The deep shade: the front plane of the snout, and the crease under the chin
                  where the neck begins. */}
              <g filter="url(#capy-soft14)">
                <circle cx="160" cy="62" r="22" fill="#ffb347" opacity="0.8" />
                <circle cx="164" cy="112" r="20" fill="#d4283a" opacity="0.5" />
                <circle cx="68" cy="100" r="24" fill="#84471f" opacity="0.5" />
                <circle cx="118" cy="122" r="24" fill="#935227" opacity="0.6" />
                <circle cx="90" cy="170" r="12" fill="#e3e23a" opacity="0.5" />
              </g>
              <ellipse cx="132" cy="147" rx="52" ry="11" transform="rotate(-3 132 147)" fill="#5a1a10" opacity="0.4" filter="url(#capy-soft8)" />
              <ellipse cx="210" cy="99" rx="30" ry="63" transform="rotate(-3 210 99)" fill="url(#capy-snout)" />
              {/* The coin's light on the forehead under it. It comes and goes with the coin
                  (capy-shadow in globals.css), as the coin's shadow did. */}
              <ellipse className="capy-shadow" cx="118" cy="50" rx="34" ry="16" transform="rotate(-14 118 50)" fill="url(#capy-bounce)" opacity="0.3" />
              <ellipse cx="200" cy="52" rx="14" ry="12.5" transform="rotate(20 200 52)" fill="#3a0f08" />
              <ellipse cx="194" cy="56.5" rx="6.5" ry="5" transform="rotate(20 194 56.5)" fill="#7a2416" />
            </g>
            {/* The front edge of the snout: one thin lit line, so the dark plane and the nose
                on it end at an edge and not in the page behind. */}
            <path d="M186 45.6C196 50 200.4 62 201 76C203 98 203 116 200 131C199 139 195.6 146 190 151" fill="none" stroke="#ffb08a" strokeOpacity="0.6" strokeWidth="1.2" strokeLinecap="round" />
          </g>
          <path d="M194 74C196.5 95 195 120 190 139.5" fill="none" stroke="#1a0906" strokeWidth="3.2" strokeLinecap="round" />
          {/* The eye: the lower part of an oval under one flat lid bar. A blink squashes this
              group down onto the eye's bottom edge, so a dark sliver is left: the closed eye. */}
          <g className="capy-eye">
            {/* Half as big again as first drawn: at the header's size that eye was 3px. */}
            <g transform="translate(104 86) scale(1.5) translate(-104 -86)">
              <ellipse cx="104" cy="84" rx="8" ry="9.6" transform="rotate(7 104 84)" fill="#1a0906" clipPath="url(#capy-open)" />
              <path d="M93.6 81.3L115.2 84" fill="none" stroke="#1a0906" strokeWidth="3.6" strokeLinecap="round" />
            </g>
          </g>
        </g>
        {/* The coin, standing on its edge on the head and leaning. Placed in the box's own
            coordinates, outside the tipped head, so it falls and is tossed straight up and
            down. */}
        <g className="capy-coin">
          <g transform="translate(81.4 41.9) rotate(-27) scale(1.6) translate(-121.2 -46.6)">
            <ellipse cx="116" cy="31.2" rx="12.4" ry="15.4" fill="url(#capy-coin-edge)" />
            <rect x="116" y="15.8" width="5.2" height="30.8" fill="url(#capy-coin-edge)" />
            {/* The same green, caught on the low corner of the coin's edge. */}
            <path d="M108.4 42.5A11.8 14.8 0 0 1 104.4 33.8" fill="none" stroke="#a3e635" strokeOpacity="0.9" strokeWidth="1.1" strokeLinecap="round" />
            <ellipse cx="121.2" cy="31.2" rx="12.4" ry="15.4" fill="url(#capy-coin-face)" />
            <ellipse cx="121.2" cy="31.2" rx="9.6" ry="12.4" fill="none" stroke="#7d8797" strokeOpacity="0.5" strokeWidth="1.5" />
            <g clipPath="url(#capy-coin-in)">
              <path d="M106 24.5L136 13.5V20.5L106 32.5Z" fill="#fff" opacity="0.34" />
              <path d="M106 36L136 24V26.6L106 38.8Z" fill="#fff" opacity="0.2" />
            </g>
            <path d="M128 18.9A11.9 14.9 0 0 1 132.9 33.6" fill="none" stroke="#ffffff" strokeOpacity="0.95" strokeWidth="1.15" strokeLinecap="round" />
            {/* The coin becomes the coin found by search, while one is shown above the list:
                its logo, laid over the coin face (CapyCoin in capy-motion.tsx gives it its
                picture and shows it). At the header's size it is 9px tall: its colour and a
                hint of its mark. */}
            <image data-capy-logo="" clipPath="url(#capy-coin-in)" x="105.8" y="15.8" width="30.8" height="30.8" preserveAspectRatio="xMidYMid slice" style={{ display: 'none' }} />
          </g>
        </g>
      </g>
    </svg>
  )
}
