import type { AlacEvaluation, Highlight } from "@/types/exam";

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
  ]);
  const tokens = factLower
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !stopWords.has(w));
  if (!tokens.length) return false;
  const hits = tokens.filter((t) => answerLower.includes(t)).length;
  return hits >= Math.max(2, Math.ceil(tokens.length * 0.5));
}

export function getFallbackEvaluation(
  answer: string,
  questionFacts: string[] = ["the material facts in the fact pattern"]
): AlacEvaluation {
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
    ? questionFacts.filter((fact) => matchesFact(lower, fact))
    : [];
  const missed = questionFacts.filter((fact) => !spotted.includes(fact));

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

  const factRatio = questionFacts.length ? spotted.length / questionFacts.length : 0;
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

  return {
    total_score: total,
    categorical_answer: pillar(
      categoricalScore,
      2,
      hasPosition
        ? "Your opening takes a clear, decisive position up front."
        : "Begin your first sentence with an unequivocal 'Yes.' or 'No.' directly answering the call of the question."
    ),
    legal_basis: {
      ...pillar(
        legalScore,
        3,
        legalScore === 3
          ? "Strong statutory anchoring with specific Philippine legal citations."
          : legalScore === 2
          ? "A legal authority is signposted; state the exact codal provision or controlling doctrine and its elements."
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
          : ["Cite the specific codal article/section and its required elements"],
    },
    application: {
      ...pillar(
        applicationScore,
        4,
        applicationScore >= 3
          ? "Good fact-to-law integration across the key fact pattern details."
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
        ? "Your response closes consistently with your opening position."
        : "End with a crisp, one-sentence conclusion (e.g., 'Hence, ...') stating the exact legal consequence or remedy."
    ),
    bar_examiner_overall_note:
      total >= 8
        ? "Bar-ready ALAC discipline. Keep tightening precision on statutory elements and remedies. (Local instant evaluator — add GEMINI_API_KEY in .env.local for live Gemini 2.5 Flash grading.)"
        : "Tighten the bridge between the statutory elements and the missed material facts below. (Local instant evaluator — add GEMINI_API_KEY in .env.local for live Gemini 2.5 Flash grading.)",
    improved_version_preserving_voice: hasPosition
      ? `${trimmed}\n\nApplying the controlling Philippine doctrine to the material facts—particularly ${
          missed[0] ?? questionFacts[0]
        }—every requisite must be weighed against the parties' actual conduct. Hence, the stated position stands and dictates the proper legal remedy.`
      : `No. Under the controlling Philippine statutory rule and jurisprudence, each requisite must be evaluated against the material facts, including ${questionFacts
          .slice(0, 2)
          .join(" and ")}. Applying the rule here, the claim cannot be sustained as framed. Hence, relief must follow the remedy strictly authorized by law.`,
  };
}
