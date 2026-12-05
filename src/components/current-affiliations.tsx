import { ArrowUpRightIcon } from "@/components/external-link";
import { OrgLogo } from "@/components/org-logo";
import { education } from "@/content/education";
import { companies } from "@/content/experience";

/**
 * Current company and school, the way LinkedIn surfaces them on a profile:
 * stacked at the opposite end of the header from the name, dropping onto its
 * own line once the row runs out of width.
 *
 * Derived from the experience and education lists rather than restated, so the
 * "Present" entry is the single source of truth, ending a role in one place
 * removes it from here too.
 */
export function CurrentAffiliations({
  className = "",
}: {
  className?: string;
}) {
  const employer = companies.find((c) =>
    c.positions.some((p) => p.end === "Present"),
  );
  const job = employer?.positions.find((p) => p.end === "Present");
  const study = education.find((e) => e.end === "Present");

  // The current role and the current degree can be at the same place (a
  // research post at the university you study at). One row then, not the
  // same logo and name twice.
  const sameOrg = employer?.org === study?.institution;

  // Ternaries, not `&&`: a failed `&&` evaluates to `false`, which the filter
  // below (looking for undefined) would let through to the render.
  const items = [
    employer && job && !sameOrg
      ? {
          key: "job",
          org: employer.org,
          detail: job.title,
          logo: employer.logo,
        }
      : undefined,
    study
      ? {
          key: "study",
          org: study.institution,
          detail: study.degree,
          logo: study.headerLogo ?? study.logo,
        }
      : undefined,
    // Under the institution, since the scholarship is held there. The visible
    // text is the title, not the sponsor: "Turkcell" alone would read as an
    // employer, which it is not.
    study?.scholarship
      ? {
          key: "scholarship",
          org: study.scholarship.org,
          label: study.scholarship.title,
          detail: undefined,
          logo: study.scholarship.logo,
          href: study.scholarship.href,
        }
      : undefined,
  ].filter((item) => item !== undefined);

  if (items.length === 0) return null;

  return (
    // Below md, a row of logo badges: stacked, two of them reached down past
    // "Welcome, I'm" to within 5px of the name on a 360px phone. Side by side
    // they stay level with the greeting. md and up, a column of logo + name.
    <ul className={`flex gap-2.5 md:flex-col ${className}`}>
      {items.map((item) => (
        // Below md, the logo alone, as a badge beside the name: the full
        // name takes a whole row of a phone's header to state one fact. The
        // name is hidden visually only (max-md:sr-only), so a screen reader
        // still hears it, and title gives sighted readers a tooltip.
        <li
          key={item.key}
          title={"label" in item ? item.label : item.org}
          className="flex items-center gap-2.5"
        >
          {"href" in item && item.href ? (
            // The whole row is the link, logo included, so on a phone,
            // where only the logo shows, the badge itself is what you tap.
            // The arrow is a bare icon here, not a boxed button: the header
            // is a quiet list of names, and a box would outweigh them.
            <a
              href={item.href}
              target="_blank"
              rel="noopener"
              className="group flex items-center gap-2.5"
            >
              <OrgLogo src={item.logo} name={item.org} />
              <span className="font-semibold text-sm leading-snug transition-colors group-hover:text-accent max-md:sr-only">
                {item.label}
                {/* Non-breaking, and inside the text's span: the arrow
                    stays on the last word's line and hides with the text
                    on a phone. align-[-1px] sets it on the baseline. */}
                {" "}
                <ArrowUpRightIcon className="inline h-3.5 w-3.5 align-[-1px] text-muted transition-colors group-hover:text-accent" />
                <span className="sr-only"> (opens in a new tab)</span>
              </span>
            </a>
          ) : (
            <>
              <OrgLogo src={item.logo} name={item.org} />
              <span className="font-semibold text-sm leading-snug max-md:sr-only">
                {"label" in item ? item.label : item.org}
                {item.detail ? (
                  <span className="sr-only">, {item.detail}</span>
                ) : null}
              </span>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
