// LM-FE-14: decorative success mark (ring and tick draw once, under 1 s). Inline SVG, no Lottie.
// Colours come from theme variables, so light, dark and Arabic need nothing extra. Motion is in app/anim.css.
export function SuccessMark({ size = 64 }: { size?: number }) {
  return (
    <svg
      className="state-anim state-anim-success"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle className="sa-track" cx="32" cy="32" r="28" />
      <circle className="sa-ring" cx="32" cy="32" r="28" pathLength={1} />
      <path className="sa-tick" d="M20 33 L28 41 L44 24" pathLength={1} />
    </svg>
  );
}

export default SuccessMark;
