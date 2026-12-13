import { CaseField, LetterSelection } from '../types';

/**
 * Normalizes Devanagari/Latin text for consistent wake-word matching
 * (handles composed vs decomposed nukta characters like अर्ज़ी / अर्ज़ी).
 */
function normalizeVoiceText(raw: string): string {
  return raw.normalize('NFC').trim();
}

const LATIN_WAKE_WORD_REGEX = /\b(arzi|arzee|arji|bolo)\b/i;
const HINDI_WAKE_WORD_REGEX = /(अर्ज़ी|अर्जी|अर्ज़ी|बोलो)/;

/**
 * Matches only the supported wake words: "Arzi", "अर्ज़ी" (or "अर्जी"),
 * and "Bolo" / "बोलो".
 */
export function containsWakeWord(transcript: string): boolean {
  const clean = normalizeVoiceText(transcript);
  if (!clean) return false;
  return LATIN_WAKE_WORD_REGEX.test(clean) || HINDI_WAKE_WORD_REGEX.test(clean);
}

export type ReadyLetterCommand =
  | { type: 'read' }
  | { type: 'download' }
  | { type: 'whatsapp' }
  | { type: 'start_again' }
  | { type: 'change_field'; fieldQuery: string };

/**
 * Parses post-letter-ready voice commands in English and Hindi:
 * - "read it" / "पढ़ो"
 * - "download" / "डाउनलोड"
 * - "WhatsApp" / "भेजो"
 * - "start again" / "नई अर्ज़ी"
 * - "change [field]" (and Hindi "[field] बदलो" / "बदलो [field]")
 */
export function parseReadyLetterCommand(
  transcript: string
): ReadyLetterCommand | null {
  const clean = normalizeVoiceText(transcript)
    .replace(/[.!?।,]+$/g, '')
    .trim();
  if (!clean) return null;

  // 1. Read it / पढ़ो
  if (
    /^(?:please\s+)?(?:read\s+it(?:\s+(?:to\s+me|aloud))?|read\s+(?:the\s+)?letter|read\s+aloud|पढ़ो|पढ़ो|पढ़कर\s+सुनाओ|पढ़िए|पढ़िए|सुनाओ)$/i.test(
      clean
    )
  ) {
    return { type: 'read' };
  }

  // 2. Download / डाउनलोड
  if (
    /^(?:please\s+)?(?:download(?:\s+(?:it|pdf|letter))?|save\s+pdf|print(?:\s+(?:it|pdf))?|डाउनलोड(?:\s+करो|\s+कीजिए)?|पीडीएफ\s*डाउनलोड)$/i.test(
      clean
    )
  ) {
    return { type: 'download' };
  }

  // 3. WhatsApp / भेजो
  if (
    /^(?:please\s+)?(?:(?:share|send)\s+(?:on|via|to)\s+)?(?:whatsapp|whats\s+app)|(?:व्हाट्सऐप|व्हाट्सएप)(?:\s+(?:पर\s+)?भेजो)?|भेजो$/i.test(
      clean
    )
  ) {
    return { type: 'whatsapp' };
  }

  // 4. Start again / नई अर्ज़ी
  if (
    /^(?:please\s+)?(?:start\s+again|start\s+over|new\s+arzi|new\s+petition|नई\s*(?:अर्ज़ी|अर्जी|अर्ज़ी)|नया\s+आवेदन|फिर\s+से\s+शुरू(?:\s+करो)?)$/i.test(
      clean
    )
  ) {
    return { type: 'start_again' };
  }

  // 5. Change [field] (English & Hindi)
  const changeEnMatch = clean.match(
    /^(?:please\s+)?(?:change|edit|fix|update)\s+(?:the\s+|my\s+)?(.+)$/i
  );
  if (changeEnMatch?.[1]?.trim()) {
    return {
      type: 'change_field',
      fieldQuery: changeEnMatch[1].trim(),
    };
  }

  const changeHiSuffixMatch = clean.match(
    /^(.+?)\s+(?:बदलो|बदलें|बदल\s+दो|बदल\s+दीजिए|सुधारो|ठीक\s+करो)$/i
  );
  if (changeHiSuffixMatch?.[1]?.trim()) {
    return {
      type: 'change_field',
      fieldQuery: changeHiSuffixMatch[1].trim(),
    };
  }

  const changeHiPrefixMatch = clean.match(
    /^(?:बदलो|बदलें|सुधारो)\s+(.+)$/i
  );
  if (changeHiPrefixMatch?.[1]?.trim()) {
    return {
      type: 'change_field',
      fieldQuery: changeHiPrefixMatch[1].trim(),
    };
  }

  return null;
}

const FIELD_ALIAS_SPECS: Array<{
  queryPattern: RegExp;
  fieldLabelPattern: RegExp;
  letterFallbackPattern?: RegExp;
}> = [
  {
    queryPattern: /^(name|full\s*name|applicant\s*name|my\s*name|नाम|मेरा\s*नाम)$/i,
    fieldLabelPattern: /^(applicant\s*)?(full\s*)?(name|citizen|petitioner|नाम)$/i,
  },
  {
    queryPattern: /^(village|ward|gram|गाँव|गांव|ग्राम)$/i,
    fieldLabelPattern: /^(village|ward|gram|गाँव|ग्राम|கிராமம்|ஊர்|গ্রাম|గ్రామం)$/i,
  },
  {
    queryPattern: /^(taluk|taluka|block|tehsil|mandal|ब्लॉक|तहसील|तालुका|प्रखंड)$/i,
    fieldLabelPattern: /^(taluk|taluka|block|tehsil|mandal|sub-?division|ब्लॉक|तहसील|तालुका|प्रखंड|வட்டம்|தாலுகா|మండలం)$/i,
  },
  {
    queryPattern: /^(district|dist|जिला|ज़िला|जिल्हा)$/i,
    fieldLabelPattern: /^(district|जिला|ज़िला|जिल्हा|மாவட்டம்|জেলা|జిల్లా)$/i,
  },
  {
    queryPattern: /^(state|राज्य)$/i,
    fieldLabelPattern: /^(state|राज्य|மாநிலம்|রাজ্য|రాష్ట్రం)$/i,
  },
  {
    queryPattern: /^(location|address|place|पता|जगह)$/i,
    fieldLabelPattern: /^(location|address|village|district|place|पता)$/i,
  },
  {
    queryPattern: /^(pin\s*code|pincode|पिन\s*कोड)$/i,
    fieldLabelPattern: /^(pin\s*code|pincode|पिन\s*कोड)$/i,
  },
  {
    queryPattern: /^(pension\s*id|ppo|id|number|नंबर|आईडी)$/i,
    fieldLabelPattern: /(id|number|card|ref|ppo|khata|khasra|survey|patta)/i,
  },
  {
    queryPattern: /^(ration\s*card|card\s*number|राशन\s*कार्ड)$/i,
    fieldLabelPattern: /ration\s*card|card\s*number|application/i,
  },
  {
    queryPattern: /^(last\s*paid|month|date|incident\s*date|तारीख|महीना)$/i,
    fieldLabelPattern: /last\s*paid|last\s*payment|since|month|date/i,
    letterFallbackPattern: /Date:\s*([^\n]+)/i,
  },
  {
    queryPattern: /^(issue|problem|details|subject|information|समस्या|विवरण)$/i,
    fieldLabelPattern: /issue|problem|information|details|subject/i,
    letterFallbackPattern: /Details of issue:\s*([^\n]+)/i,
  },
  {
    queryPattern: /^(mobile|phone|mobile\s*number|फोन|मोबाइल)$/i,
    fieldLabelPattern: /mobile|phone/i,
    letterFallbackPattern: /Mobile:\s*([^\n]+)/i,
  },
  {
    queryPattern: /^(authority|officer|office|अधिकारी|कार्यालय)$/i,
    fieldLabelPattern: /authority|officer|office|department/i,
    letterFallbackPattern: /To,\s*\n(?:The\s+)?([^\n]+)/i,
  },
];

function makeSelection(
  letter: string,
  start: number,
  length: number
): LetterSelection {
  const end = start + length;
  return {
    start,
    end,
    selectedText: letter.slice(start, end),
    beforeText: letter.slice(Math.max(0, start - 600), start),
    afterText: letter.slice(end, Math.min(letter.length, end + 600)),
  };
}

/**
 * Finds the best text span in the letter for a "change [field]" voice command.
 */
export function findFieldSelectionInLetter(
  letter: string,
  fields: CaseField[],
  fieldQuery: string
): LetterSelection | null {
  if (!letter.trim()) return null;
  const query = fieldQuery.trim();
  const lowerQuery = query.toLowerCase();

  // 1. Direct match against collected case fields (by label or alias)
  const alias = FIELD_ALIAS_SPECS.find((spec) => spec.queryPattern.test(query));

  const matchedField =
    fields.find((f) => f.label.toLowerCase().includes(lowerQuery)) ||
    (alias
      ? fields.find((f) => alias.fieldLabelPattern.test(f.label.trim()))
      : undefined);

  if (matchedField && matchedField.value.trim()) {
    const val = matchedField.value.trim();
    const idx = letter.indexOf(val);
    if (idx !== -1) {
      return makeSelection(letter, idx, val.length);
    }
    const valNoDot = val.replace(/\.+$/, '');
    const idxNoDot = letter.indexOf(valNoDot);
    if (idxNoDot !== -1) {
      return makeSelection(letter, idxNoDot, valNoDot.length);
    }
  }

  // 2. Fallback to standard letter sections or bracketed placeholders
  if (alias?.letterFallbackPattern) {
    const m = alias.letterFallbackPattern.exec(letter);
    if (m?.[1]) {
      const span = m[1].trim();
      const idx = letter.indexOf(span, m.index);
      if (idx !== -1) {
        return makeSelection(letter, idx, span.length);
      }
    }
  }

  // 3. Match any [placeholder] containing the spoken field name
  const placeholderRe = /\[[^\]\n]+\]/g;
  let phMatch: RegExpExecArray | null;
  while ((phMatch = placeholderRe.exec(letter)) !== null) {
    if (phMatch[0].toLowerCase().includes(lowerQuery)) {
      return makeSelection(letter, phMatch.index, phMatch[0].length);
    }
  }

  return null;
}
