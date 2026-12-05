import type { ReactNode } from "react";
import { ExpandableBullets } from "@/components/expandable-bullets";
import { ExternalChip } from "@/components/external-link";
import { OrgLogo } from "@/components/org-logo";
import type { Company, Position } from "@/content/experience";

const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

/** Parses the "Jun. 2024" / "May 2023" / "Present" forms used in content/. */
function parseMonth(value: string): Date | null {
  if (/^present$/i.test(value.trim())) return new Date();
  const match = value
    .trim()
    .toLowerCase()
    .match(/^([a-z]+)\.?\s+(\d{4})$/);
  if (!match) return null;
  const month = MONTHS.indexOf(match[1].slice(0, 3));
  if (month < 0) return null;
  return new Date(Number(match[2]), month, 1);
}

/**
 * "1 yr 4 mos", the way LinkedIn counts it, inclusive of both end months, so
 * Jun 2024 to Jun 2024 is 1 mo rather than 0.
 *
 * Note this resolves at build time for anything still "Present", so the figure
 * ages until the next deploy. Acceptable for a page that redeploys on edit;
 * worth revisiting if the site ever goes a year without a build.
 */
export function formatDuration(start: string, end: string): string | null {
  const from = parseMonth(start);
  const to = parseMonth(end);
  if (!from || !to) return null;

  const months =
    (to.getFullYear() - from.getFullYear()) * 12 +
    (to.getMonth() - from.getMonth()) +
    1;
  if (months <= 0) return null;

  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} yr${years > 1 ? "s" : ""}`);
  if (rest > 0) parts.push(`${rest} mo${rest > 1 ? "s" : ""}`);
  return parts.join(" ");
}

/** Total tenure across every position held at one company. */
function companyTenure(company: Company): string | null {
  // The earliest start and the latest end, found by date rather than by list
  // position: concurrent roles (İTÜ's) are ordered by importance, not by
  // date, so "the last one listed started first" no longer holds.
  const byDate = (a: string, b: string) =>
    (parseMonth(a)?.getTime() ?? 0) - (parseMonth(b)?.getTime() ?? 0);
  const starts = company.positions.map((p) => p.start).sort(byDate);
  const ends = company.positions.map((p) => p.end).sort(byDate);
  return formatDuration(starts[0], ends[ends.length - 1]);
}

/**
 * One row of the rail: a marker, a connector line down to the next row, and the
 * content beside it.
 *
 * The connector is flex-1 inside a flex column, so it stretches to whatever
 * height the row's content happens to be, no fixed heights, and no absolutely
 * positioned rule behind the list that has to be kept in sync.
 */
function Row({
  marker,
  connector,
  gap,
  pad = "",
  className = "",
  children,
}: {
  marker: ReactNode;
  connector: boolean;
  gap: string;
  pad?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <li className={`flex ${gap} ${className}`}>
      <div className="flex flex-col items-center">
        {marker}
        {connector ? (
          <span aria-hidden="true" className="mt-2 w-px flex-1 bg-border" />
        ) : null}
      </div>
      <div className={`min-w-0 flex-1 ${pad}`}>{children}</div>
    </li>
  );
}

/**
 * Space between top-level entries, no rule and no connector.
 *
 * A rule made two employers read as separate sections of the page, and the
 * connector rail is reserved for positions *within* one employer, where the
 * line actually means continuity. Whitespace alone separates them.
 */
const ENTRY_GAP = "mt-8";

/**
 * The "Listed on İTÜ ↗" link under a role, to an outside page that confirms
 * it. A compact boxed button rather than underlined text, so the evidence is
 * easy to spot and to hit with a thumb, without growing past one line.
 */
function ProofLink({ proof }: { proof: NonNullable<Position["proof"]> }) {
  return (
    <p className="mt-2">
      <ExternalChip href={proof.href}>{proof.label}</ExternalChip>
    </p>
  );
}

function DateLine({
  start,
  end,
  className = "",
}: {
  start: string;
  end: string;
  className?: string;
}) {
  const duration = formatDuration(start, end);
  return (
    <p className={`text-muted text-sm ${className}`}>
      {/* One date when they match: a year-only role ("2025") would otherwise
          read as "2025 – 2025". It also has no months to count, so
          formatDuration returns null and no duration follows. */}
      {start === end ? start : `${start} – ${end}`}
      {duration ? ` · ${duration}` : ""}
    </p>
  );
}

/**
 * Experience as LinkedIn lays it out: a logo rail, and companies with more than
 * one position nested beneath a single company header so a transition from
 * intern to staff reads as one continuous tenure.
 */
export function ExperienceTimeline({
  companies,
  maxLines,
}: {
  companies: Company[];
  /** Lines of bullets shown before "… more". Omit to show all. */
  maxLines?: number;
}) {
  return (
    <ol className="m-0 list-none p-0">
      {companies.map((company, i) => {
        const entryGap = i > 0 ? ENTRY_GAP : "";
        const grouped = company.positions.length > 1;

        if (!grouped) {
          const role = company.positions[0];
          return (
            <Row
              key={company.org}
              gap="gap-4"
              className={entryGap}
              connector={false}
              marker={
                <OrgLogo src={company.logo} name={company.org} size={40} />
              }
            >
              <h3 className="font-semibold text-base leading-snug">
                {role.title}
              </h3>
              <p className="text-[15px] text-text-soft leading-snug">
                {company.org}
                {role.employmentType ? ` · ${role.employmentType}` : ""}
              </p>
              <DateLine start={role.start} end={role.end} className="mt-0.5" />
              {(role.location ?? company.location) ? (
                <p className="text-muted text-sm">
                  {role.location ?? company.location}
                </p>
              ) : null}
              {role.proof ? <ProofLink proof={role.proof} /> : null}
              {role.bullets.length > 0 ? (
                <div className="mt-3">
                  <ExpandableBullets
                    bullets={role.bullets}
                    maxLines={maxLines}
                  />
                </div>
              ) : null}
            </Row>
          );
        }

        const tenure = companyTenure(company);
        return (
          <Row
            key={company.org}
            gap="gap-4"
            className={entryGap}
            connector={false}
            marker={<OrgLogo src={company.logo} name={company.org} size={40} />}
          >
            <h3 className="font-semibold text-base leading-snug">
              {company.org}
            </h3>
            {tenure ? <p className="text-muted text-sm">{tenure}</p> : null}
            {company.location ? (
              <p className="text-muted text-sm">{company.location}</p>
            ) : null}

            <ol className="mt-4 m-0 list-none p-0">
              {company.positions.map((role, j) => (
                <Row
                  key={role.title}
                  gap="gap-3"
                  pad={j === company.positions.length - 1 ? "" : "pb-6"}
                  connector={j < company.positions.length - 1}
                  marker={
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-muted-light"
                    />
                  }
                >
                  <h4 className="font-semibold text-[15px] leading-snug">
                    {role.title}
                  </h4>
                  {role.employmentType ? (
                    <p className="text-[15px] text-text-soft leading-snug">
                      {role.employmentType}
                    </p>
                  ) : null}
                  <DateLine
                    start={role.start}
                    end={role.end}
                    className="mt-0.5"
                  />
                  {role.location ? (
                    <p className="text-muted text-sm">{role.location}</p>
                  ) : null}
                  {role.proof ? <ProofLink proof={role.proof} /> : null}
                  {/* No bullets, no block: an empty list would still leave
                      its top margin as a gap under the dates. */}
                  {role.bullets.length > 0 ? (
                    <div className="mt-2.5">
                      <ExpandableBullets
                        bullets={role.bullets}
                        maxLines={maxLines}
                      />
                    </div>
                  ) : null}
                </Row>
              ))}
            </ol>
          </Row>
        );
      })}
    </ol>
  );
}

export type TimelineEntry = {
  key: string;
  title: string;
  org: string;
  logo?: string;
  /** Both or neither: an entry with no dates simply shows none. */
  start?: string;
  end?: string;
  meta?: string;
  children: ReactNode;
};

/** The flat variant, for lists that never group (service, awards, and so on). */
export function Timeline({
  entries,
  logoSize = 40,
  marks = true,
}: {
  entries: TimelineEntry[];
  logoSize?: number;
  /**
   * The logo rail. Worth keeping where the marks are real logos, and worth
   * dropping where they would all be monogram fallbacks: a column of grey
   * squares spelling out initials is noise standing in for a picture that
   * does not exist.
   */
  marks?: boolean;
}) {
  return (
    <ol className="m-0 list-none p-0">
      {entries.map((entry, i) => {
        return (
          <Row
            key={entry.key}
            // No rail, no gutter: the gap exists to clear the mark.
            gap={marks ? "gap-4" : "gap-0"}
            className={i > 0 ? ENTRY_GAP : ""}
            connector={false}
            marker={
              marks ? (
                <OrgLogo src={entry.logo} name={entry.org} size={logoSize} />
              ) : null
            }
          >
            <h3 className="font-semibold text-base leading-snug">
              {entry.title}
            </h3>
            <p className="text-[15px] text-text-soft leading-snug">
              {entry.org}
            </p>
            {entry.start && entry.end ? (
              <DateLine
                start={entry.start}
                end={entry.end}
                className="mt-0.5"
              />
            ) : null}
            {entry.meta ? (
              <p className="text-muted text-sm">{entry.meta}</p>
            ) : null}
            <div className="mt-3">{entry.children}</div>
          </Row>
        );
      })}
    </ol>
  );
}
