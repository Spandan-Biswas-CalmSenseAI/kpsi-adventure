// Strict Roblox-grade player name security & profanity/evasion/PII filter.
// Synchronized with firebase-blueprint.json & firestore.rules:
// Allowed stored pattern: ^[A-Za-z0-9 _\-*]{2,20}$
// Note: Uses full-word asterisk masking (*****) matching Roblox chat security while staying 100% Firestore-valid.

export const DISPLAY_NAME_MAX_LENGTH = 20;
export const DISPLAY_NAME_MIN_LENGTH = 2;
export const DISPLAY_NAME_REGEX = /^[A-Za-z0-9 _\-*]{2,20}$/;

const SCRIPT_OR_INJECTION_PATTERN =
  /(<\s*\/?\s*[a-z]|javascript:|data:|vbscript:|on\w+\s*=|eval\s*\(|alert\s*\(|document\.|window\.|https?:\/\/|www\.|\.com\b|\.net\b|\.org\b|\.gg\b|\.io\b|\.in\b|\.xyz\b|[{}`<>;"'\\])/i;

// Roblox-style PII / offsite contact / social platform filter
const PII_OR_OFFSITE_PATTERN =
  /([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|\b(?:\+?\d[\s\-().]*){7,}\b|\b(?:discord|insta|instagram|snapchat|snap|whatsapp|telegram|tiktok|facebook|twitter|onlyfans|omegle|skype|gmail|yahoo|hotmail)\b)/i;

// Multi-word suggestive, family-insult, or abusive phrases (every word fully masked)
const BANNED_PHRASES: RegExp[] = [
  /\b(u+r+|y+o+u+r+|y+o+)\s+(d+a+d+d*y*|m+o+m+m*y*|m+u+m+m*y*|m+a+m+a+|f+a+t+h+e+r+|m+o+t+h+e+r+|s+i+s+t+e+r+|b+r+o+t+h+e+r+|w+i+f+e+|f+a+m+)\b/gi,
  /\b(d+e+e+z+)\s+(n+u+t+z*|n+u+t+s*)\b/gi,
  /\b(s+u+c+k+|e+a+t+|l+i+c+k+|k+i+s+s+)\s+(m+y+|d+i+c+k+|a+s+s+|b+a+l+l+s+|c+o+c+k+)\b/gi,
  /\b(g+o+)\s+(d+i+e+|k+y+s+|h+e+l+l+)\b/gi,
  /\b(f+u+c+k+|f+u+k+|f+c+k+|f+a+k+)\s*(y+o+u+|o+f+f+|u+|m+e+)\b/gi,
  /\b(s+o+n+)\s+(o+f+)\s+(a+)\s+(b+i+t+c+h+)\b/gi,
  /\b(m+o+t+h+e+r+|m+a+t+a+|m+a+d+a+|m+u+t+h+a+|m+o+t+h+a+|m+a+t+h+a+|m+u+d+a+)\s*[-_.]*\s*(f+u+c*k*|f+a+k+|f+u+k+|f+c+k+|f+k+|f+u+)\w*/gi,
  /\b(s+e+x+|s+e+k+s+|s+e+c+k+s+)\s*(e+r+|y+|i+e+|i+s+t+|o+r+|m+a+n+|b+o+y+|g+i+r+l+|g+o+d+|k+i+n+g+)?\b/gi,
];

// Comprehensive profanity, sexual, phonetic evasion, slur, violence, and Hinglish root list
const BANNED_ROOTS: string[] = [
  'fuck',
  'fuk',
  'fck',
  'fuq',
  'fux',
  'fvck',
  'fack',
  'fawk',
  'phuck',
  'phuk',
  'fker',
  'fukr',
  'fckr',
  'motherfu',
  'motherfk',
  'motherfa',
  'mothaf',
  'muthaf',
  'matafak',
  'matafuk',
  'matafck',
  'matafu',
  'madafak',
  'madafuk',
  'madafck',
  'mathafak',
  'mathafuk',
  'mudafak',
  'mthrfk',
  'mofo',
  'mfkr',
  'shit',
  'shyt',
  'bullsh',
  'bitch',
  'biatch',
  'btch',
  'beetch',
  'bastard',
  'bastrd',
  'asshole',
  'ashole',
  'arsehole',
  'dumbass',
  'jackass',
  'fatass',
  'badass',
  'dick',
  'dik',
  'dck',
  'cock',
  'kok',
  'pussy',
  'pusy',
  'cunt',
  'kunt',
  'whore',
  'hore',
  'slut',
  'skank',
  'thot',
  'nigger',
  'nigga',
  'niga',
  'nigr',
  'negro',
  'faggot',
  'fagot',
  'fag',
  'retard',
  'retrd',
  'porn',
  'hentai',
  'penis',
  'pnis',
  'vagina',
  'vulva',
  'clit',
  'boob',
  'titt',
  'dildo',
  'orgasm',
  'horny',
  'milf',
  'dilf',
  'nsfw',
  'nude',
  'nudes',
  'naked',
  'stripper',
  'prostit',
  'escort',
  'nazi',
  'hitler',
  'rape',
  'rapist',
  'molest',
  'pedo',
  'groomer',
  'kys',
  'ligma',
  'sugma',
  'sexer',
  'sexx',
  'sexy',
  'sexi',
  'sex',
  'secks',
  'seks',
  'cumm',
  'jizz',
  'semen',
  'sperm',
  'wank',
  'masturb',
  'fap',
  'twat',
  'prick',
  'douche',
  'moron',
  'idiot',
  'stupid',
  'loser',
  'killurself',
  'killyourself',
  'suicide',
  'terrorist',
  'cocaine',
  'heroin',
  'meth',
  'weed',
  'bhenchod',
  'behenchod',
  'bhanchod',
  'madarchod',
  'maderchod',
  'madrchod',
  'chutiya',
  'chutiye',
  'chutya',
  'chutia',
  'bhosdike',
  'bhosdi',
  'bhosda',
  'bsdk',
  'gandu',
  'gaandu',
  'gand',
  'harami',
  'haramkhor',
  'kamina',
  'kamine',
  'randi',
  'raandi',
  'lauda',
  'lawda',
  'lund',
  'loda',
  'chut',
  'tatti',
  'kutta',
  'kutti',
  'saala',
  'sala',
  'mcbc',
  'bkl',
  'mkc',
  'tmkc',
  'bhadwa',
  'bhadwe',
  'jhaant',
  'jhant',
];

const EXACT_SHORT_BANNED = new Set([
  'ass',
  'fag',
  'kys',
  'cum',
  'sex',
  'mc',
  'bc',
  'mf',
  'wtf',
  'stfu',
  'tit',
  'hoe',
  'kok',
  'dik',
  'fuk',
  'fck',
  'fuq',
  'fap',
  'suck',
  'butt',
  'poop',
  'crap',
  'damn',
  'hell',
  'piss',
  'anus',
  'anal',
  'meth',
  'weed',
  'boob',
  'tits',
  'slut',
  'porn',
  'rape',
  'nude',
  'gand',
  'lund',
  'chut',
  'bsdk',
]);

// Roblox-style suggestive number bypasses (standalone or embedded)
const SUGGESTIVE_NUMBER_PATTERN = /(?:^|[^0-9])(69|6969|42069|69420|80085|8008135|5318008)(?:$|[^0-9])/;

// Homoglyph & Cyrillic/Greek confusable mapping
const CONFUSABLE_MAP: Record<string, string> = {
  'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'у': 'y', 'х': 'x', 'і': 'i', 'ј': 'j', 'ѕ': 's', 'к': 'k', 'м': 'm', 'н': 'h', 'т': 't',
  'α': 'a', 'ε': 'e', 'ι': 'i', 'ο': 'o', 'ρ': 'p', 'τ': 't', 'υ': 'u', 'χ': 'x', 'κ': 'k',
  'ı': 'i', 'ł': 'l', 'ø': 'o', 'ß': 's', 'đ': 'd',
};

function stripInvisibleAndDiacritics(input: string): string {
  const normalized = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '');
  let out = '';
  for (const ch of normalized) {
    out += CONFUSABLE_MAP[ch.toLowerCase()] ?? ch;
  }
  return out;
}

// Roblox-style full-token asterisk masking (e.g. "sexer" -> "*****", "matafaker" -> "*********")
function maskWordFull(word: string): string {
  const len = Math.max(1, word.length);
  return '*'.repeat(len);
}

function normalizeForScan(token: string): string {
  return stripInvisibleAndDiacritics(token)
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/2/g, 'z')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/6/g, 'g')
    .replace(/7/g, 't')
    .replace(/8/g, 'b')
    .replace(/9/g, 'g')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's')
    .replace(/[|!]/g, 'i')
    .replace(/\+/g, 't')
    .replace(/v/g, 'u')
    .replace(/ph/g, 'f')
    .replace(/[^a-z]/g, '')
    .replace(/(.)\1{2,}/g, '$1$1');
}

function collapseDoubles(str: string): string {
  return str.replace(/(.)\1+/g, '$1');
}

function isTokenOffensive(token: string): boolean {
  if (SUGGESTIVE_NUMBER_PATTERN.test(token)) return true;

  const cleaned = normalizeForScan(token);
  if (!cleaned) return false;
  const collapsed = collapseDoubles(cleaned);

  if (EXACT_SHORT_BANNED.has(cleaned) || EXACT_SHORT_BANNED.has(collapsed)) return true;

  for (const root of BANNED_ROOTS) {
    if (root.length <= 3) {
      if (
        cleaned === root ||
        collapsed === root ||
        (root === 'sex' && (cleaned.startsWith('sex') || collapsed.startsWith('sex')))
      ) {
        return true;
      }
    } else if (cleaned.includes(root) || collapsed.includes(root)) {
      return true;
    }
  }
  return false;
}

export interface SanitizedNameResult {
  valid: boolean;
  sanitized: string;
  wasCensored: boolean;
  blockedReason: string | null;
}

export function sanitizeAndCensorName(rawInput: string): SanitizedNameResult {
  const deobfuscated = stripInvisibleAndDiacritics(rawInput);
  const trimmed = deobfuscated.trim();

  if (!trimmed) {
    return {
      valid: false,
      sanitized: '',
      wasCensored: false,
      blockedReason: 'Please enter a player name.',
    };
  }

  if (SCRIPT_OR_INJECTION_PATTERN.test(trimmed)) {
    return {
      valid: false,
      sanitized: '*'.repeat(Math.min(12, Math.max(4, trimmed.length))),
      wasCensored: true,
      blockedReason: 'Links, scripts, HTML tags, and code symbols are blocked.',
    };
  }

  if (PII_OR_OFFSITE_PATTERN.test(trimmed)) {
    return {
      valid: false,
      sanitized: '*'.repeat(Math.min(12, Math.max(4, trimmed.length))),
      wasCensored: true,
      blockedReason: 'Blocked by Name Security: phone numbers, emails, and social handles are not allowed.',
    };
  }

  const safeChars = trimmed
    .replace(/[^A-Za-z0-9 _\-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, DISPLAY_NAME_MAX_LENGTH);

  if (safeChars.length < DISPLAY_NAME_MIN_LENGTH) {
    return {
      valid: false,
      sanitized: safeChars,
      wasCensored: false,
      blockedReason: 'Use 2 to 20 letters, numbers, spaces, hyphens, or underscores.',
    };
  }

  let output = safeChars;
  let wasCensored = false;

  // Step 1: Censor banned multi-word phrases & prefix bypasses (e.g. "motherfu-", "matafaker", "ur mom")
  for (const phraseRegex of BANNED_PHRASES) {
    output = output.replace(phraseRegex, (match) => {
      wasCensored = true;
      return match
        .split(/\s+/)
        .map((part) => maskWordFull(part))
        .join(' ');
    });
  }

  // Step 2: Word-by-word and hyphen/underscore token inspection
  const words = output.split(' ');
  const processedWords = words.map((word) => {
    if (/^\*+$/.test(word)) return word;
    if (isTokenOffensive(word)) {
      wasCensored = true;
      return maskWordFull(word);
    }
    if (word.includes('-') || word.includes('_')) {
      const subParts = word.split(/([-_])/);
      let subChanged = false;
      const rebuilt = subParts.map((part) => {
        if (part === '-' || part === '_') return part;
        if (isTokenOffensive(part)) {
          subChanged = true;
          return maskWordFull(part);
        }
        return part;
      });
      if (subChanged) {
        wasCensored = true;
        return rebuilt.join('');
      }
    }
    return word;
  });

  output = processedWords.join(' ').slice(0, DISPLAY_NAME_MAX_LENGTH).trim();

  // Step 3: Roblox-style spaceless & punctuation-evasion sweep (e.g. "s e x e r", "m-o-t-h-e-r-f-u", "m a t a f a k e r")
  const squashed = normalizeForScan(safeChars);
  const squashedCollapsed = collapseDoubles(squashed);
  let evasionHit = SUGGESTIVE_NUMBER_PATTERN.test(safeChars);

  if (!evasionHit) {
    for (const root of BANNED_ROOTS) {
      if (
        (root.length >= 4 && (squashed.includes(root) || squashedCollapsed.includes(root))) ||
        (root === 'sex' && (squashed.startsWith('sex') || squashedCollapsed.startsWith('sex') || squashed.includes('sexer'))) ||
        (root.length === 3 && (squashed === root || squashedCollapsed === root))
      ) {
        evasionHit = true;
        break;
      }
    }
  }

  if (evasionHit) {
    wasCensored = true;
    output = output
      .split(' ')
      .map((w) => maskWordFull(w))
      .join(' ');
  }

  // Step 4: Require at least 2 uncensored alphanumeric characters so fully-profane names are blocked Roblox-style
  const remainingCleanChars = output.replace(/[^A-Za-z0-9]/g, '');
  if (wasCensored && remainingCleanChars.length < DISPLAY_NAME_MIN_LENGTH) {
    return {
      valid: false,
      sanitized: output,
      wasCensored: true,
      blockedReason: 'Blocked by Roblox-grade Name Security. Please pick a clean player name.',
    };
  }

  if (!DISPLAY_NAME_REGEX.test(output)) {
    return {
      valid: false,
      sanitized: output,
      wasCensored,
      blockedReason: 'Name must be 2 to 20 safe characters.',
    };
  }

  return {
    valid: true,
    sanitized: output,
    wasCensored,
    blockedReason: null,
  };
}

// ============================================================================
// REAL-TIME GLOBAL CHAT MODERATION (Reuses exact Roblox-grade security engine)
// Synchronized with firebase-blueprint.json & firestore.rules:
// Allowed stored pattern: ^[A-Za-z0-9 _\-\*\.\,\!\?\:\;\'\(\)\+\&\/]{1,200}$
// ============================================================================

export const CHAT_MESSAGE_MAX_LENGTH = 200;
export const CHAT_MESSAGE_REGEX = /^[A-Za-z0-9 _\-*.,!?:;'()+&/]{1,200}$/;

export interface ModeratedChatResult {
  valid: boolean;
  sanitized: string;
  wasCensored: boolean;
  blockedReason: string | null;
}

export function sanitizeAndModerateChatMessage(rawInput: string): ModeratedChatResult {
  const deobfuscated = stripInvisibleAndDiacritics(rawInput);
  const trimmed = deobfuscated.replace(/\s+/g, ' ').trim();

  if (!trimmed) {
    return {
      valid: false,
      sanitized: '',
      wasCensored: false,
      blockedReason: 'Type a message to send.',
    };
  }

  if (SCRIPT_OR_INJECTION_PATTERN.test(trimmed)) {
    return {
      valid: false,
      sanitized: '*'.repeat(Math.min(12, Math.max(4, trimmed.length))),
      wasCensored: true,
      blockedReason: 'Links, HTML tags, and scripts are blocked in chat.',
    };
  }

  if (PII_OR_OFFSITE_PATTERN.test(trimmed)) {
    return {
      valid: false,
      sanitized: '*'.repeat(Math.min(12, Math.max(4, trimmed.length))),
      wasCensored: true,
      blockedReason: 'Blocked by Chat Security: phone numbers, emails, and social handles are not allowed.',
    };
  }

  // Strip any disallowed control/markup symbols while preserving safe chat punctuation
  const safeText = trimmed
    .replace(/[^A-Za-z0-9 _\-*.,!?:;'()+&/]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, CHAT_MESSAGE_MAX_LENGTH);

  if (!safeText) {
    return {
      valid: false,
      sanitized: '',
      wasCensored: false,
      blockedReason: 'Please use standard letters, numbers, or punctuation.',
    };
  }

  let output = safeText;
  let wasCensored = false;

  // Step 1: Censor multi-word offensive phrases
  for (const phraseRegex of BANNED_PHRASES) {
    output = output.replace(phraseRegex, (match) => {
      wasCensored = true;
      return match
        .split(/\s+/)
        .map((part) => maskWordFull(part))
        .join(' ');
    });
  }

  // Step 2: Word-by-word and punctuated token inspection (preserves trailing punctuation like "!")
  const words = output.split(' ');
  const processedWords = words.map((word) => {
    if (/^\*+$/.test(word)) return word;

    const match = word.match(/^([.,!?:;'()+&/]*)([A-Za-z0-9_\-*]+)([.,!?:;'()+&/]*)$/);
    const prefix = match ? match[1] : '';
    const core = match ? match[2] : word;
    const suffix = match ? match[3] : '';

    if (isTokenOffensive(core)) {
      wasCensored = true;
      return `${prefix}${maskWordFull(core)}${suffix}`;
    }

    if (core.includes('-') || core.includes('_') || core.includes('.')) {
      const subParts = core.split(/([-_.])/);
      let subChanged = false;
      const rebuilt = subParts.map((part) => {
        if (part === '-' || part === '_' || part === '.') return part;
        if (isTokenOffensive(part)) {
          subChanged = true;
          return maskWordFull(part);
        }
        return part;
      });
      if (subChanged) {
        wasCensored = true;
        return `${prefix}${rebuilt.join('')}${suffix}`;
      }
    }

    return word;
  });

  output = processedWords.join(' ').slice(0, CHAT_MESSAGE_MAX_LENGTH).trim();

  // Step 3: Sliding-window spaceless evasion check (catches "s e x e r", "m a t a f a k e r", "f u c k"
  // even inside a longer sentence without false-flagging innocent adjacent words)
  const finalWords = output.split(' ');
  for (let i = 0; i < finalWords.length; i++) {
    // Check spans of 2 to 10 consecutive short/split tokens (e.g. "m o t h e r f u" or "f u c k")
    let combined = '';
    for (let j = i; j < Math.min(finalWords.length, i + 10); j++) {
      const w = finalWords[j];
      if (/^\*+$/.test(w)) break;
      const norm = normalizeForScan(w);
      if (!norm) break;
      combined += norm;
      if (j > i && combined.length >= 3 && combined.length <= 16) {
        const collapsed = collapseDoubles(combined);
        let hit = false;
        // Only trigger multi-token squash when at least one token is short (1-4 chars) to prevent cross-word false positives
        let hasShortSplit = false;
        for (let k = i; k <= j; k++) {
          if (normalizeForScan(finalWords[k]).length <= 4) {
            hasShortSplit = true;
            break;
          }
        }
        if (hasShortSplit) {
          for (const root of BANNED_ROOTS) {
            if (
              (root.length >= 4 && (combined.includes(root) || collapsed.includes(root))) ||
              (root === 'sex' && (combined === 'sex' || combined.startsWith('sexer')))
            ) {
              hit = true;
              break;
            }
          }
        }
        if (hit) {
          wasCensored = true;
          for (let k = i; k <= j; k++) {
            finalWords[k] = maskWordFull(finalWords[k]);
          }
          break;
        }
      }
    }
  }

  output = finalWords.join(' ').slice(0, CHAT_MESSAGE_MAX_LENGTH).trim();

  // Step 4: Block messages that are purely censored profanity/slurs (zero clean words left)
  const remainingCleanChars = output.replace(/[^A-Za-z0-9]/g, '');
  if (wasCensored && remainingCleanChars.length === 0) {
    return {
      valid: false,
      sanitized: output,
      wasCensored: true,
      blockedReason: 'Blocked by Chat Security. Keep the Basecamp chat friendly!',
    };
  }

  if (!CHAT_MESSAGE_REGEX.test(output)) {
    return {
      valid: false,
      sanitized: output,
      wasCensored,
      blockedReason: 'Message contains unsupported symbols.',
    };
  }

  return {
    valid: true,
    sanitized: output,
    wasCensored,
    blockedReason: null,
  };
}

