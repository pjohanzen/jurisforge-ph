import type { AlacEvaluation, Highlight } from "@/lib/types/domain";

export const addHighlight = (highlights: Highlight[], next: Highlight): Highlight[] => {
  if (next.end <= next.start) return highlights;
  const nonOverlapping = highlights.filter(
    (h) => h.end <= next.start || h.start >= next.end
  );
  return [...nonOverlapping, next].sort((a, b) => a.start - b.start);
};

export const clearHighlights = (_highlights: Highlight[]) => [];
export const tickTime = (seconds: number) => Math.max(0, seconds - 1);
export const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;

function matchesFact(answerLower: string, fact: string): boolean {
  const factLower = fact.toLowerCase();
  if (answerLower.includes(factLower)) return true;
  const stopWords = new Set([
    "the",
    "and",
    "was",
    "were",
    "that",
    "this",
    "with",
    "from",
    "into",
    "only",
    "same",
    "after",
    "before",
    "based",
    "claims",
    "have",
    "their",
    "about",
    "which",
    "where",
    "when",
    "then",
  ]);
  const tokens = factLower
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !stopWords.has(w));
  if (!tokens.length) return false;
  const hits = tokens.filter((t) => answerLower.includes(t)).length;
  return hits >= Math.max(2, Math.ceil(tokens.length * 0.5));
}

function deriveFactsFromPattern(factPattern?: string): string[] {
  if (!factPattern) return [];
  const sentences = factPattern
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20 && !s.endsWith("?"));

  return sentences.slice(0, 5).map((sentence) =>
    sentence.length > 140 ? `${sentence.slice(0, 137).trimEnd()}...` : sentence
  );
}

export function getFallbackEvaluation(
  answer: string,
  questionFacts: string[] = [],
  factPattern?: string
): AlacEvaluation {
  const effectiveFacts =
    questionFacts.length > 0
      ? questionFacts
      : deriveFactsFromPattern(factPattern);
  const trackedFacts =
    effectiveFacts.length > 0
      ? effectiveFacts
      : ["the material facts stated in the problem"];

  const trimmed = answer.trim();
  const lower = trimmed.toLowerCase();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;

  const hasPosition = /^(yes|no|it depends|partially|generally)\b/i.test(trimmed);
  const lawMatches = trimmed.match(
    /(article\s+\d+[\w()-]*|art\.\s*\d+[\w()-]*|section\s+\d+|sec\.\s*\d+|1987\s+constitution|civil\s+code|revised\s+penal\s+code|labor\s+code|rules\s+of\s+court|revised\s+corporation\s+code|local\s+government\s+code|cpra|code\s+of\s+professional\s+responsibility|doctrine\s+of\s+[\w\s]+|rule\s+\d+)/gi
  );
  const uniqueCitations = lawMatches
    ? Array.from(new Set(lawMatches.map((m) => m.trim()))).slice(0, 4)
    : [];
  const hasGeneralLaw =
    uniqueCitations.length > 0 ||
    /(article|constitution|civil code|revised penal code|labor code|rule|doctrine|statute|jurisprudence|jurisdiction|code)/i.test(
      trimmed
    );

  const spotted = trimmed
    ? trackedFacts.filter((fact) => matchesFact(lower, fact))
    : [];
  const missed = trackedFacts.filter((fact) => !spotted.includes(fact));

  const hasConclusionMarker =
    /(therefore|thus|hence|accordingly|in conclusion|consequently|for these reasons)/i.test(
      trimmed
    );

  const categoricalScore = hasPosition ? 2 : trimmed.length > 25 ? 1 : 0;
  const legalScore =
    uniqueCitations.length >= 2
      ? 3
      : uniqueCitations.length === 1 || hasGeneralLaw
      ? 2
      : 0;

  const factRatio = trackedFacts.length ? spotted.length / trackedFacts.length : 0;
  const applicationScore =
    factRatio >= 0.75
      ? 4
      : factRatio >= 0.5
      ? 3
      : spotted.length >= 1
      ? 2
      : words > 40
      ? 1
      : 0;

  const conclusionScore =
    hasConclusionMarker && words >= 35 ? 1 : words >= 80 ? 1 : 0;

  const total = Math.min(
    10,
    categoricalScore + legalScore + applicationScore + conclusionScore
  );

  const pillar = (score: number, max: number, feedback: string) => ({
    score,
    status:
      score === 0
        ? ("MISSING" as const)
        : score >= max * 0.7
        ? ("PASS" as const)
        : ("NEEDS_WORK" as const),
    feedback,
  });

  const suggestions: string[] = [];
  if (!hasPosition) {
    suggestions.push(
      "Open your first sentence with a clear categorical position (Yes or No) directly answering the call of the question."
    );
  }
  if (legalScore < 3) {
    suggestions.push(
      "State the exact Philippine codal article, Rule of Court, or controlling Supreme Court doctrine along with its requisites."
    );
  }
  if (missed.length > 0) {
    suggestions.push(
      `Apply the governing rule explicitly to these unaddressed facts: ${missed
        .slice(0, 2)
        .join("; ")}.`
    );
  }
  if (conclusionScore < 1) {
    suggestions.push(
      "End with a concise one-sentence conclusion (for example, 'Hence, ...') stating the exact legal consequence or remedy."
    );
  }

  const improved = trimmed
    ? suggestions.length > 0
      ? `${trimmed}\n\nStructural suggestions:\n${suggestions
          .map((item) => `- ${item}`)
          .join("\n")}`
      : `${trimmed}\n\nStructural check: all four ALAC sections are present. Verify your statutory elements and legal conclusion against the governing law.`
    : `ALAC structural outline:\n${suggestions
        .map((item) => `- ${item}`)
        .join("\n")}`;

  return {
    total_score: total,
    source: "local_check",
    categorical_answer: pillar(
      categoricalScore,
      2,
      hasPosition
        ? "Your opening takes a clear, decisive position up front."
        : "Begin your first sentence with a direct position answering the call of the question."
    ),
    legal_basis: {
      ...pillar(
        legalScore,
        3,
        legalScore === 3
          ? "Specific Philippine statutory or doctrinal references are present."
          : legalScore === 2
          ? "A legal authority is referenced; state the exact codal provision or controlling doctrine and its elements."
          : "State the governing Philippine statutory provision, constitutional clause, or Supreme Court doctrine."
      ),
      cited_correctly: uniqueCitations.length
        ? uniqueCitations
        : hasGeneralLaw
        ? ["General legal authority referenced"]
        : [],
      missing_or_inaccurate:
        legalScore >= 3
          ? []
          : ["Cite the specific codal article or section and its required elements"],
    },
    application: {
      ...pillar(
        applicationScore,
        4,
        applicationScore >= 3
          ? "Good fact-to-law coverage across the key details in the problem."
          : applicationScore >= 2
          ? "You connected part of the rule to the facts, but left key material facts unaddressed."
          : "Map each element of the controlling rule explicitly to the material facts in the prompt."
      ),
      spotted_facts: spotted,
      missed_material_facts: missed,
    },
    conclusion: pillar(
      conclusionScore,
      1,
      conclusionScore === 1
        ? "Your response closes with a concluding statement."
        : "End with a crisp, one-sentence conclusion (for example, 'Hence, ...') stating the exact legal consequence or remedy."
    ),
    bar_examiner_overall_note:
      total >= 8
        ? "Local demo structural check: all four ALAC parts are present. This checks essay structure only, not doctrinal accuracy."
        : "Local demo structural check: tighten the bridge between the legal rule and the unaddressed material facts below. This checks essay structure only, not doctrinal accuracy.",
    improved_version_preserving_voice: improved,
  };
}
