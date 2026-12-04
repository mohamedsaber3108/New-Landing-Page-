// LM-FE-14: decorative empty-state art (a magnifier with a dash, drawn once, under 1 s). Inline SVG, no Lottie.
// The handle is not mirrored in RTL: it is a picture, not a direction. Motion is in app/anim.css.
export function EmptyStateArt({ size = 64 }: { size?: number }) {
  return (
    <svg
      className="state-anim state-anim-empty"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle className="sa-lens" cx="28" cy="28" r="18" pathLength={1} />
      <path className="sa-dash" d="M21 28 H35" />
      <path className="sa-handle" d="M41 41 L56 56" pathLength={1} />
    </svg>
  );
}

export default EmptyStateArt;
