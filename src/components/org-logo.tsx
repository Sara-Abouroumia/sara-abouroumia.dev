import Image from "next/image";

/**
 * Logos sit on a fixed white tile in both themes rather than on --bg. The marks
 * we carry are dark ink meant for a light ground. ITU's navy seal would all but
 * vanish on the dark palette, and recoloring someone's mark is not an option.
 * White rather than cream so Nextarp's own white matte blends into the tile;
 * in light mode the tile disappears into the page entirely.
 */
const LOGO_TILE = "rounded-[5px] bg-white";

/**
 * Marks that carry their own light ground, or need none, and so skip the
 * tile. A property of the image file rather than of where it is shown, which
 * is why it lives here, keyed by path, and not as a flag on every content
 * entry that uses the logo.
 *
 *   itu-badge.png       The header's İTÜ mark: the seal on a white disc,
 *                       round like the Turkcell mark beside it and the same
 *                       full size, so the two read as a pair in the dark
 *                       header. The timeline uses itu-crest.png, which keeps
 *                       the tile like the logos around it.
 *   turkcell-symbol.png Bright yellow, which reads on both themes as is.
 */
const SELF_STANDING = new Set([
  "/logos/itu-badge.png",
  "/logos/turkcell-symbol.png",
]);

/**
 * Square org mark, with a monogram fallback.
 *
 * Follows <Avatar />: until a real asset lands in public/logos/, render a
 * deliberate monogram rather than a broken image or an empty grey box.
 */
export function OrgLogo({
  src,
  name,
  size = 26,
  tile,
}: {
  src?: string;
  name: string;
  size?: number;
  /**
   * Force the white tile on or off. Left out, it follows SELF_STANDING:
   * on for every logo except those.
   */
  tile?: boolean;
}) {
  if (src) {
    const tiled = tile ?? !SELF_STANDING.has(src);
    return (
      <Image
        src={src}
        alt=""
        width={size}
        height={size}
        className={`shrink-0 object-contain ${tiled ? LOGO_TILE : ""}`}
        style={{ width: size, height: size }}
      />
    );
  }

  const monogram = name
    .split(/\s+/)
    .slice(0, 3)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}
      className="flex shrink-0 items-center justify-center rounded-[5px] border border-border bg-panel font-semibold text-muted tracking-[0.02em]"
    >
      {monogram}
    </span>
  );
}
