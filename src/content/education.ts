export type Education = {
  institution: string;
  degree: string;
  /** Shown after the degree, so written to follow a comma. */
  honors?: string;
  start: string;
  end: string;
  location: string;
  /** Square logo in public/logos/. Falls back to a monogram when unset. */
  logo?: string;
  /**
   * A different file for the header, where the logo sits in a row of round
   * marks instead of in the square-tile column of the timeline. Falls back
   * to `logo`.
   */
  headerLogo?: string;
  /**
   * The facts that are not courses: thesis, supervisor, capstone. Rendered as bullets, the same as an experience entry.
   */
  details?: string[];
  /**
   * The courses worth naming, not the transcript. Picked for the direction the
   * site argues for (AI, security, systems), because a reader scans this line
   * for keywords, and every course that is not one dilutes the ones that are.
   */
  coursework?: string[];
  /**
   * A named scholarship held during the degree. While the degree is current,
   * <CurrentAffiliations /> shows it in the header as its own row, under the
   * institution: the sponsor's logo beside `title`.
   */
  scholarship?: {
    title: string;
    /** The sponsor, for the logo's accessible name. */
    org: string;
    /** Square logo in public/logos/. */
    logo?: string;
    /** An official page that confirms it. Makes the header row a link. */
    href?: string;
  };
};

/** Reverse-chronological: the current degree leads. */
export const education: Education[] = [
  {
    institution: "Istanbul Technical University",
    degree: "M.S. in Computer Engineering (with thesis)",
    // The seal on the white tile, like every logo in the timeline; in the
    // header, the round badge, to pair with the round Turkcell mark.
    logo: "/logos/itu-crest.png",
    headerLogo: "/logos/itu-badge.png",
    start: "Jul. 2026",
    end: "Present",
    location: "İstanbul, Türkiye",
    details: [
      "Thesis on using AI to address cybersecurity threats, with an emphasis on intrusion detection and network security",
      "Supervised by Prof. Dr. Abdul Halim Zaim",
      // The honour sits with the degree; the work it funds is under
      // Experience, as the Turkcell Funded Researcher role.
      "Turkcell Research Scholar: scholarship funded by Turkcell under its agreement with İTÜ",
    ],
    scholarship: {
      title: "Turkcell Research Scholar",
      org: "Turkcell",
      // Cropped square from turkcell_logo.png, the original, whose wide
      // canvas would shrink the mark to a dot in a square tile. Transparent,
      // and Turkcell yellow holds up on both themes, so no white tile.
      logo: "/logos/turkcell-symbol.png",
      // The İTÜ staff page listing the Turkcell funded researchers.
      href: "https://bbf.itu.edu.tr/en/staff/turkcell-research-assistants",
    },
    // "Current courses" on the CV: the degree is in its first term.
    coursework: [
      "Deep Learning",
      "Machine Learning",
      "Computer Networks",
      "Special Topics in Computer Engineering",
    ],
  },
  {
    institution: "Abdullah Gul University",
    degree: "B.S. in Computer Engineering",
    logo: "/logos/agu.png",
    // Lower case: the page joins it to the degree with a comma, so it reads
    // "B.S. in Computer Engineering, graduated with honors".
    honors: "Graduated with honors",
    start: "Sep. 2019",
    end: "Jun. 2024",
    location: "Kayseri, Turkey",
    details: [
      "Capstone (A): Diabetic Foot Ulcer Classification Using CNN Transfer Learning and TPU Acceleration",
    ],
    // As on the CV. The minus is U+2212, the typographic one, rather than a
    // hyphen, which sits too low and too short beside a capital letter.
    coursework: [
      "Network Security (A)",
      "Computer Networks (A−)",
      "Machine Learning in Python (A−)",
      "Probability and Statistics (A)",
      "Linear Algebra (A)",
      "Operating Systems (A)",
      "Computer Organization (A)",
    ],
  },
];
