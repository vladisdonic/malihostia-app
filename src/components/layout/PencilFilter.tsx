/** Shared "pencil" displacement filter for hand-drawn strokes (url(#mxPencil)). */
export function PencilFilter() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <filter id="mxPencil" filterUnits="userSpaceOnUse" x="-20" y="-20" width="1700" height="400">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={7} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" />
        </filter>
      </defs>
    </svg>
  )
}
