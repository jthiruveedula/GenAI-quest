/**
 * Level 0 discoveries — GenAI Quest M1-T10 (panel M1-5).
 *
 * "Break the tokenizer": the landing playground rewards feeding the
 * machine stranger and stranger text. Six input classes, each with a
 * field-journal reaction. Detection is pure and deterministic over
 * the learner's current text; stamps accumulate in the component (a
 * discovery, once made, stays made for the session).
 */

export type DiscoveryId = "emoji" | "non-latin" | "code" | "numbers" | "caps" | "repeated";

export interface DiscoveryInfo {
  id: DiscoveryId;
  label: string;
  reaction: string;
}

export const DISCOVERY_INFO: Readonly<Record<DiscoveryId, DiscoveryInfo>> = {
  emoji: {
    id: "emoji",
    label: "Emoji",
    reaction:
      "An emoji is not one piece — the machine falls back to byte pieces, and a single smiley can cost more than a long word.",
  },
  "non-latin": {
    id: "non-latin",
    label: "Non-Latin script",
    reaction:
      "A different script, a different split: text the merge table rarely saw is cut into far smaller pieces — and costs more per word.",
  },
  code: {
    id: "code",
    label: "Code",
    reaction:
      "Code shatters beautifully — brackets, operators and indents are all pieces of their own. This is why code eats context windows.",
  },
  numbers: {
    id: "numbers",
    label: "Numbers",
    reaction:
      "Numbers are chopped into short digit runs, which is one reason models are shaky at arithmetic: they never see the whole number at once.",
  },
  caps: {
    id: "caps",
    label: "ALL CAPS",
    reaction:
      "Shouting changes the split — capitalised runs are rarer in the training text, so the machine cuts them differently.",
  },
  repeated: {
    id: "repeated",
    label: "Repeated letters",
    reaction:
      "Streeetch a word and the pieces multiply: 'sooo' is not the word 'so' to the machine — it is a small crowd of pieces.",
  },
};

export const DISCOVERY_ORDER: readonly DiscoveryId[] = [
  "emoji",
  "non-latin",
  "code",
  "numbers",
  "caps",
  "repeated",
];

/** Detect every discovery class present in a text. */
export function detectDiscoveries(text: string): DiscoveryId[] {
  const found: DiscoveryId[] = [];
  if (/\p{Extended_Pictographic}/u.test(text)) found.push("emoji");
  if (
    [...text].some(
      (ch) => /\p{L}/u.test(ch) && !/\p{Script=Latin}/u.test(ch),
    )
  ) {
    found.push("non-latin");
  }
  if (/[{}();=<>]|=>|\b(?:def|function|return|import|class|const)\b/.test(text)) {
    found.push("code");
  }
  if (/\d/.test(text)) found.push("numbers");
  if (/\b[A-Z]{3,}\b/.test(text)) found.push("caps");
  if (/([A-Za-z])\1\1/.test(text)) found.push("repeated");
  return found;
}

/** Discoveries needed before the road into Waypoint 1 opens (M1-5). */
export const DISCOVERIES_TO_UNLOCK = 3;
