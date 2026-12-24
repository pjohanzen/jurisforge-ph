export interface SplitCallResult {
  factPattern: string;
  questionPrompt: string;
}

interface SentenceSpan {
  start: number;
  end: number;
  text: string;
  paragraphIndex: number;
}

const ABBREVIATIONS = new Set([
  "art",
  "arts",
  "sec",
  "secs",
  "no",
  "nos",
  "inc",
  "corp",
  "co",
  "ltd",
  "jr",
  "sr",
  "dr",
  "atty",
  "attys",
  "mr",
  "mrs",
  "ms",
  "st",
  "sp",
  "rep",
  "sen",
  "hon",
  "pres",
  "gov",
  "gen",
  "col",
  "lt",
  "sgt",
  "pvt",
  "rev",
  "blg",
  "jan",
  "feb",
  "mar",
  "apr",
  "jun",
  "jul",
  "aug",
  "sep",
  "sept",
  "oct",
  "nov",
  "dec",
  "vs",
  "v",
  "etc",
  "al",
  "eg",
  "ie",
  "am",
  "pm",
  "ph",
  "p",
  "pp",
  "par",
  "pars",
  "vol",
  "vols",
  "dept",
  "brgy",
  "ave",
  "blvd",
  "rd",
]);

/**
 * Splits a normalized prompt into sentence spans with exact character offsets in `text`,
 * ignoring sentence-like punctuation inside quotation marks, decimals, initials, and
 * legal abbreviations (Art., Sec., No., R.A., G.R., Corp., Atty., etc.).
 */
function tokenizeSentences(text: string): SentenceSpan[] {
  const spans: SentenceSpan[] = [];
  let paraIdx = 0;
  let i = 0;
  const len = text.length;

  while (i < len && /\s/.test(text[i])) i++;
  let sentStart = i;
  let quoteDepth = 0;

  while (i < len) {
    const ch = text[i];

    // Paragraph break always finishes the current sentence
    if (ch === "\n" && text[i + 1] === "\n") {
      const seg = text.slice(sentStart, i).trimEnd();
      if (seg.length > 0) {
        spans.push({
          start: sentStart,
          end: sentStart + seg.length,
          text: seg,
          paragraphIndex: paraIdx,
        });
      }
      paraIdx++;
      i += 2;
      while (i < len && /\s/.test(text[i])) i++;
      sentStart = i;
      quoteDepth = 0;
      continue;
    }

    if (ch === "“") {
      quoteDepth++;
      i++;
      continue;
    }
    if (ch === "”") {
      if (quoteDepth > 0) quoteDepth--;
      // Handle American-style punctuation inside closing quote: `...Parliament.” Is...`
      if (quoteDepth === 0 && i > sentStart && /[.?!]/.test(text[i - 1])) {
        const endPos = i + 1;
        const atEnd = endPos >= len;
        const followedBySpace = endPos < len && (text[endPos] === " " || text[endPos] === "\n");
        if (atEnd || followedBySpace) {
          let nextIdx = endPos;
          while (nextIdx < len && text[nextIdx] === " ") nextIdx++;
          const nextChar = text[nextIdx] ?? "";
          if (atEnd || /^[A-Z(“"(\[]/.test(nextChar) || text[endPos] === "\n") {
            const seg = text.slice(sentStart, endPos).trimEnd();
            if (seg.length > 0) {
              spans.push({
                start: sentStart,
                end: sentStart + seg.length,
                text: seg,
                paragraphIndex: paraIdx,
              });
            }
            i = endPos;
            while (i < len && text[i] === " ") i++;
            if (text[i] === "\n" && text[i + 1] === "\n") {
              paraIdx++;
              i += 2;
              while (i < len && /\s/.test(text[i])) i++;
            }
            sentStart = i;
            continue;
          }
        }
      }
      i++;
      continue;
    }
    if (ch === '"') {
      const wasOpen = quoteDepth > 0;
      quoteDepth = wasOpen ? 0 : 1;
      if (wasOpen && quoteDepth === 0 && i > sentStart && /[.?!]/.test(text[i - 1])) {
        const endPos = i + 1;
        const atEnd = endPos >= len;
        const followedBySpace = endPos < len && (text[endPos] === " " || text[endPos] === "\n");
        if (atEnd || followedBySpace) {
          let nextIdx = endPos;
          while (nextIdx < len && text[nextIdx] === " ") nextIdx++;
          const nextChar = text[nextIdx] ?? "";
          if (atEnd || /^[A-Z(“"(\[]/.test(nextChar) || text[endPos] === "\n") {
            const seg = text.slice(sentStart, endPos).trimEnd();
            if (seg.length > 0) {
              spans.push({
                start: sentStart,
                end: sentStart + seg.length,
                text: seg,
                paragraphIndex: paraIdx,
              });
            }
            i = endPos;
            while (i < len && text[i] === " ") i++;
            if (text[i] === "\n" && text[i + 1] === "\n") {
              paraIdx++;
              i += 2;
              while (i < len && /\s/.test(text[i])) i++;
            }
            sentStart = i;
            continue;
          }
        }
      }
      i++;
      continue;
    }

    if (quoteDepth === 0 && (ch === "?" || ch === "!" || ch === ".")) {
      // Include closing quotes/brackets immediately attached to the punctuation
      let endPos = i + 1;
      while (endPos < len && /[”"'\])]/.test(text[endPos])) {
        endPos++;
      }

      const atEnd = endPos >= len;
      const followedBySpace = endPos < len && (text[endPos] === " " || text[endPos] === "\n");

      if (atEnd || followedBySpace) {
        let isBreak = true;

        if (ch === "." && !atEnd) {
          // Look at token immediately before the period
          const before = text.slice(sentStart, i);
          const wordMatch = before.match(/([A-Za-z0-9]+)$/);
          const prevWord = wordMatch ? wordMatch[1] : "";
          const prevLower = prevWord.toLowerCase();

          // Find first non-whitespace char after the period
          let nextIdx = endPos;
          while (nextIdx < len && text[nextIdx] === " ") nextIdx++;
          const nextChar = text[nextIdx] ?? "";

          // Don't break on known legal/title abbreviations (but ALL-CAPS "SEC." at sentence end
          // is the Securities and Exchange Commission, not "Sec. 5").
          if (
            ABBREVIATIONS.has(prevLower) &&
            !(prevWord === "SEC" && !/^\d/.test(nextChar))
          ) {
            isBreak = false;
          }
          // Don't break on single-letter middle initials / sub-item labels ("L. Hernando", "a. Is", "R.A.")
          else if (prevWord.length === 1 && /[A-Za-z]/.test(prevWord)) {
            isBreak = false;
          }
          // Don't break on dotted initialisms like "a.m.", "p.m.", "U.S.", "E.O.", "B.M.", "G.R."
          else if (/(?:^|\s|\()[A-Za-z](?:\.[A-Za-z])+$/.test(before)) {
            isBreak = false;
          }
          // Don't break on decimals like "1.8" (already guarded by followedBySpace, but also "No. 1.")
          else if (/^\d+$/.test(prevWord) && /^[a-z0-9]/.test(nextChar)) {
            isBreak = false;
          }
          // Don't break if next token starts with lowercase (unless it's a sub-question label like "a. " or "(a) ")
          else if (
            /^[a-z]/.test(nextChar) &&
            !/^[a-z]\.\s+/.test(text.slice(nextIdx))
          ) {
            isBreak = false;
          }
        }

        if (isBreak) {
          const seg = text.slice(sentStart, endPos).trimEnd();
          if (seg.length > 0) {
            spans.push({
              start: sentStart,
              end: sentStart + seg.length,
              text: seg,
              paragraphIndex: paraIdx,
            });
          }
          i = endPos;
          while (i < len && text[i] === " ") i++;
          if (text[i] === "\n" && text[i + 1] === "\n") {
            paraIdx++;
            i += 2;
            while (i < len && /\s/.test(text[i])) i++;
          }
          sentStart = i;
          continue;
        }
      }
    }

    i++;
  }

  if (sentStart < len) {
    const seg = text.slice(sentStart).trimEnd();
    if (seg.length > 0) {
      spans.push({
        start: sentStart,
        end: sentStart + seg.length,
        text: seg,
        paragraphIndex: paraIdx,
      });
    }
  }

  return spans;
}

const TRAILING_FOLLOWUP_RE =
  /^(?:Explain(?:\s+your\s+answer)?(?:\s+briefly)?|Explain\s+briefly(?:\s+and\s+give\s+[^.]+)?|Discuss(?:\s+briefly)?|Reason\(s\)|Reasons|Justify(?:\s+your\s+answer)?|State\s+your\s+reasons?|Provide\s+your\s+reasons?|Omit\s+[^.]+|Answer\s+briefly|Give\s+reasons?|\(\d+\s+points?\))\.?$/i;

const IMPERATIVE_CALL_RE =
  /^(?:(?:(?:Based\s+on\s+[^,]+|Absent\s+[^,]+|Assuming\s+[^,]+|If\s+you\s+(?:were|are)\s+[^,]+|As\s+(?:the\s+|a\s+)?[^,]+),\s*)?(?:Prepare|Draft|Rule\s+on|Resolve|Decide|Identify|Discuss|Explain|State|Compute|Determine|Advise|Distinguish|Differentiate|Compare|Enumerate|Define|Cite|Outline|Write|Compose|Formulate|Give|Distribute|Provide\s+your\s+legal\s+advice)\b)/i;

const TYPO_QUESTION_RE =
  /^(?:Is|Are|Was|Were|May|Can|Could|Will|Would|Should|Did|Does|Do|Who|What|Which|How|Where|When|Why)\s+[^.?!]+\.$/i;

function isDialogueQuestion(sent: string): boolean {
  return /^Q:\s*/i.test(sent);
}

function isCallQuestion(sent: string): boolean {
  if (isDialogueQuestion(sent)) return false;
  return /\?\s*(?:[”"'\])]*)(?:\s*\(\d+\s+points?\))?$/.test(sent);
}

function isSubQuestionStart(sent: string): string | null {
  const m = sent.match(/^(?:\(([a-e])\)|([a-e])\.)\s+/i);
  if (!m) return null;
  return (m[1] ?? m[2]).toLowerCase();
}

function findTrailingSubQuestionStart(spans: SentenceSpan[]): number | null {
  // Ignore trailing "(5 points)" standalone span when inspecting the tail
  let tailIdx = spans.length - 1;
  while (tailIdx >= 0 && /^\(\d+\s+points?\)$/i.test(spans[tailIdx].text)) {
    tailIdx--;
  }
  if (tailIdx < 1) return null;

  // Walk backwards from tail to see if the trailing spans form a lettered sub-question block
  // starting at (a) or a. and containing at least (b) or b.
  let lastLetter: string | null = null;
  let lastLetterSpanIdx = -1;

  for (let i = tailIdx; i >= 0; i--) {
    const letter = isSubQuestionStart(spans[i].text);
    if (letter) {
      lastLetter = letter;
      lastLetterSpanIdx = i;
      break;
    }
    // Allow multi-sentence content inside the final sub-question only within the same paragraph
    if (spans[i].paragraphIndex !== spans[tailIdx].paragraphIndex) {
      return null;
    }
  }

  if (!lastLetter || lastLetter === "a" || lastLetterSpanIdx < 1) {
    return null;
  }

  // Walk backwards across contiguous letters down to "a"
  let expectedCode = lastLetter.charCodeAt(0) - 1;
  let aSpanIdx = -1;
  const subBlockStartIndices: number[] = [lastLetterSpanIdx];

  for (let i = lastLetterSpanIdx - 1; i >= 0; i--) {
    const letter = isSubQuestionStart(spans[i].text);
    if (letter && letter.charCodeAt(0) === expectedCode) {
      subBlockStartIndices.push(i);
      if (letter === "a") {
        aSpanIdx = i;
        break;
      }
      expectedCode--;
    } else if (letter) {
      // Unexpected letter order
      return null;
    } else {
      // Only allow non-labeled sentences inside the same paragraph as the next sub-item's predecessor
      const nextSubIdx = subBlockStartIndices[subBlockStartIndices.length - 1];
      if (spans[i].paragraphIndex === spans[nextSubIdx].paragraphIndex) {
        return null;
      }
    }
  }

  if (aSpanIdx < 0) return null;

  // Check if the sentence immediately before "(a)" is an imperative intro like
  // "Give the reglementary periods for filing the following:"
  if (aSpanIdx > 0) {
    const intro = spans[aSpanIdx - 1];
    if (
      /:\s*$/.test(intro.text) &&
      IMPERATIVE_CALL_RE.test(intro.text)
    ) {
      return intro.start;
    }
  }

  // Verify the block is genuinely calls (contains at least one ? or imperative call verb)
  const blockText = spans
    .slice(aSpanIdx, tailIdx + 1)
    .map((s) => s.text)
    .join(" ");
  if (!blockText.includes("?") && !IMPERATIVE_CALL_RE.test(spans[aSpanIdx].text.replace(/^(?:\([a-e]\)|[a-e]\.)\s+/i, ""))) {
    return null;
  }

  return spans[aSpanIdx].start;
}

/**
 * Splits a verbatim Bar exam prompt into `factPattern` and `questionPrompt` (the call).
 *
 * Guarantees exact lossless round-trip:
 * - When `factPattern` is empty, `questionPrompt === promptText.trim()`.
 * - Otherwise, `factPattern + sep + questionPrompt === promptText.trim()` where `sep`
 *   is either `" "` or `"\n\n"` (the exact original separator from `promptText`).
 */
export function splitCall(promptText: string): SplitCallResult {
  const trimmed = promptText.trim();
  if (!trimmed) {
    return { factPattern: "", questionPrompt: "" };
  }

  const spans = tokenizeSentences(trimmed);
  if (spans.length <= 1) {
    return { factPattern: "", questionPrompt: trimmed };
  }

  // 1. Adjacent trailing sub-questions (a)/(b) or a./b. (with optional imperative intro)
  const subStart = findTrailingSubQuestionStart(spans);
  if (subStart !== null) {
    return sliceAt(trimmed, subStart);
  }

  // 2. Check if the final paragraph is an imperative call (with no "?" in the final paragraph,
  //    e.g., practical exercises after Q&A dialogue as in 2024 Criminal Q20).
  const lastParaIdx = spans[spans.length - 1].paragraphIndex;
  const lastParaSpans = spans.filter((s) => s.paragraphIndex === lastParaIdx);
  const lastParaHasQuestion = lastParaSpans.some((s) => isCallQuestion(s.text));

  if (!lastParaHasQuestion) {
    // Walk back across trailing follow-ups like "Explain." / "Omit the caption..." / "(5 points)"
    let idx = spans.length - 1;
    while (idx > 0 && TRAILING_FOLLOWUP_RE.test(spans[idx].text)) {
      idx--;
    }
    if (IMPERATIVE_CALL_RE.test(spans[idx].text) || TYPO_QUESTION_RE.test(spans[idx].text)) {
      return sliceAt(trimmed, spans[idx].start);
    }
  }

  // 3. Standard case: find the last question sentence (not a Q: dialogue line).
  let lastQuestionIdx = -1;
  for (let i = spans.length - 1; i >= 0; i--) {
    if (isCallQuestion(spans[i].text)) {
      lastQuestionIdx = i;
      break;
    }
  }

  if (lastQuestionIdx >= 0) {
    // Include immediately preceding contiguous question sentences in the same paragraph
    // (e.g., "Is X liable? If so, for what crime? Explain.").
    let callStartIdx = lastQuestionIdx;
    while (
      callStartIdx > 0 &&
      spans[callStartIdx - 1].paragraphIndex === spans[lastQuestionIdx].paragraphIndex &&
      isCallQuestion(spans[callStartIdx - 1].text)
    ) {
      callStartIdx--;
    }
    return sliceAt(trimmed, spans[callStartIdx].start);
  }

  // 4. Fallback: trailing imperative call across the whole prompt (e.g. single-paragraph prompt with no "?")
  let idx = spans.length - 1;
  while (idx > 0 && TRAILING_FOLLOWUP_RE.test(spans[idx].text)) {
    idx--;
  }
  return sliceAt(trimmed, spans[idx].start);
}

function sliceAt(trimmed: string, splitIdx: number): SplitCallResult {
  if (splitIdx <= 0) {
    return { factPattern: "", questionPrompt: trimmed };
  }
  const factPattern = trimmed.slice(0, splitIdx).trimEnd();
  const questionPrompt = trimmed.slice(splitIdx).trimStart();
  return { factPattern, questionPrompt };
}
