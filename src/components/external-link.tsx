import type { ReactNode } from "react";

/**
 * The "opens on another site" arrow, drawn as an SVG rather than the ↗
 * character: a font's glyph varies in weight and baseline from one typeface
 * to the next, while this matches the stroke of the site's other line icons.
 */
export function ArrowUpRightIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  );
}

/**
 * The shared shell of both buttons below: a small bordered box that lifts to
 * the accent on hover. `ground` is the fill, chosen per place so the box
 * always sits one step off what is behind it (--bg on a panel, --panel on
 * the page).
 */
const BOX =
  "inline-flex items-center justify-center rounded-[5px] border border-border transition-colors hover:border-accent hover:text-accent";

/**
 * Only the arrow, in its own box: for a line whose text already says what is
 * being linked. `label` is not shown; it names the link for a screen reader
 * and is the tooltip on hover, since an arrow alone cannot say where it goes.
 */
export function ExternalIconButton({
  href,
  label,
  ground = "bg-bg",
  className = "",
}: {
  href: string;
  label: string;
  ground?: string;
  className?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      aria-label={`${label} (opens in a new tab)`}
      title={label}
      className={`${BOX} ${ground} h-[22px] w-[22px] text-muted ${className}`}
    >
      <ArrowUpRightIcon className="h-3.5 w-3.5" />
    </a>
  );
}

/**
 * Words and the arrow in one compact box: for a link that has to say what it
 * is on its own, like "Listed on İTÜ" under a role.
 */
export function ExternalChip({
  href,
  children,
  ground = "bg-panel",
  className = "",
}: {
  href: string;
  children: ReactNode;
  ground?: string;
  className?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className={`${BOX} ${ground} h-7 gap-1.5 px-2.5 font-medium text-[13px] text-text-soft ${className}`}
    >
      {children}
      {/* Accent at rest, so the arrow is the part that catches the eye. */}
      <ArrowUpRightIcon className="h-3.5 w-3.5 text-accent" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
