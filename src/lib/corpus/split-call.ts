/**
 * Splits a verbatim Bar question into the facts and the call of the question ("Is X correct? Explain.").
 * Nothing is reworded: `factPattern + separator + questionPrompt` is always the original text.
 */
export interface SplitQuestion {
  factPattern: string;
  separator: string;
  /** Empty when the whole text is a single question with no facts, e.g. "Define laches." */
  questionPrompt: string;
}

/** Periods after these never end a sentence. */
const TITLE_ABBREVIATION =
  /(?:^|[\s(“"])(?:Atty|Attys|Mr|Mrs|Ms|Dr|Engr|Hon|Gen|Gov|Rep|Sen|Col|Capt|Sgt|Lt|Maj|Prof|St|Sta|Sto|No|Nos|Sec|Secs|Art|Arts|Par|Pars|vs?|e\.g|i\.e|Brgy|Blg)\.$/;
/** Periods after these end a sentence only when a question or instruction follows. */
const TRAILING_ABBREVIATION = /(?:^|\s)(?:Inc|Corp|Co|Ltd|Jr|Sr|a\.m|p\.m|etc|[A-Z](?:\.[A-Z])*)\.$/;

const INSTRUCTION =
  /^(?:\(?[a-z0-9]{1,2}[).]\s+)?(?:Explain|Discuss|Decide|Rule|Reason|Resolve|State|Define|Distinguish|Differentiate|Enumerate|Identify|Name|List|Give|Cite|Justify|Draft|Prepare|Write|Compose|Compute|Determine|Assume|Omit|Support|Provide|Briefly|Limit|Please|As (?:counsel|the judge|judge|a judge|the lawyer|a lawyer)|Do not|You (?:may|need|are|should))\b/;
const QUESTION_START =
  /^(?:\(?[a-z0-9]{1,2}[).]\s+)?(?:Is|Are|Was|Were|Do|Does|Did|Has|Have|Had|Can|Could|May|Might|Must|Shall|Should|Will|Would|What|When|Where|Which|Who|Whom|Whose|Why|How|If|In|On|Under|Assuming|Suppose|Given|Based)\b/;
/** A question typed without its question mark, or an instruction that opens with a role or a condition. */
const UNMARKED_QUESTION = /^(?:Is|Are|Was|Were|Do|Does|Did|Can|May|Should|Will|Would)\b/;
const INLINE_INSTRUCTION = /,\s+(?:briefly\s+)?(?:discuss|rule|decide|explain|resolve|draft|prepare|determine)\b/;
/** "a." or "2." on its own labels the sub-question that follows. */
const LIST_LABEL = /^\s*[a-z0-9]{1,2}\.$/i;
const POINTS_NOTE = /^\(\s*\d+(?:\s*%|\s+points?)[^)]*\)$/i;

interface Sentence {
  text: string;
  start: number;
}

function toSentences(text: string): Sentence[] {
  const sentences: Sentence[] = [];
  const boundary = /([.?!][”"’')\]]*)(\s+)|\n\n/g;
  let start = 0;
  let match: RegExpExecArray | null;

  while ((match = boundary.exec(text)) !== null) {
    const isParagraph = match[1] === undefined;
    const end = match.index + (match[1]?.length ?? 0);
    const next = match.index + match[0].length;
    const sentence = text.slice(start, end);
    const rest = text.slice(next, next + 60);

    if (!isParagraph && !match[2].includes("\n\n") && match[1] === ".") {
      if (TITLE_ABBREVIATION.test(sentence) || LIST_LABEL.test(sentence)) continue;
      if (TRAILING_ABBREVIATION.test(sentence) && !INSTRUCTION.test(rest) && !QUESTION_START.test(rest)) {
        continue;
      }
      if (!/^[A-Z0-9“"(₱‘]/.test(rest)) continue;
    }
    if (sentence.trim()) sentences.push({ text: sentence, start });
    start = next;
  }
  if (text.slice(start).trim()) sentences.push({ text: text.slice(start), start });
  return sentences;
}

function isCall(sentence: string): boolean {
  const s = sentence.trim();
  return (
    /\?[”"’')\]]*(?:\s*\(\d+[^)]*\))?$/.test(s) ||
    INSTRUCTION.test(s) ||
    UNMARKED_QUESTION.test(s) ||
    INLINE_INSTRUCTION.test(s) ||
    POINTS_NOTE.test(s)
  );
}

export function splitCall(promptText: string): SplitQuestion {
  const whole: SplitQuestion = { factPattern: promptText, separator: "", questionPrompt: "" };
  const sentences = toSentences(promptText);

  let first = sentences.length;
  while (first > 0 && isCall(sentences[first - 1].text)) first--;
  if (first === sentences.length || first === 0) return whole;

  if (sentences.slice(first).every((sentence) => POINTS_NOTE.test(sentence.text.trim()))) return whole;

  const callStart = sentences[first].start;
  const factPattern = promptText.slice(0, callStart).trimEnd();
  if (!factPattern) return whole;

  return {
    factPattern,
    separator: promptText.slice(factPattern.length, callStart),
    questionPrompt: promptText.slice(callStart),
  };
}
