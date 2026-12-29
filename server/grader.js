// Shared profanity filter, nickname sanitizer, and smart math answer evaluator

const BLOCKED_WORDS = [
  'fuck', 'shit', 'bitch', 'asshole', 'bastard', 'cunt', 'dick', 'cock',
  'pussy', 'slut', 'whore', 'fag', 'nigger', 'nigga', 'retard', 'penis',
  'vagina', 'boob', 'porn', 'sex', 'nazi', 'hitler', 'kill', 'suicide',
  'crap', 'damn', 'hell', 'wanker', 'bollocks', 'twat', 'prick', 'arse',
  'dumbass', 'jackass', 'stfu', 'wtf', 'lmfao', 'milf', 'bdsm', 'hentai',
];

const LEET_MAP = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  '$': 's',
  '!': 'i',
};

export function normalizeForFilter(input) {
  return String(input || '')
    .toLowerCase()
    .replace(/[013457@$!]/g, (ch) => LEET_MAP[ch] || ch)
    .replace(/[^a-z]/g, '');
}

export function containsProfanity(name) {
  const cleaned = normalizeForFilter(name);
  if (!cleaned) return false;
  return BLOCKED_WORDS.some((word) => cleaned.includes(word));
}

export function sanitizeDisplayName(raw) {
  const trimmed = String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 22);
  return trimmed;
}

const CALLSIGN_ADJECTIVES = [
  'Neon', 'Prime', 'Quantum', 'Vector', 'Cyber', 'Hyper', 'Apex', 'Sigma',
  'Turbo', 'Pulse', 'Nova', 'Matrix', 'Orbit', 'Cobalt', 'Solar', 'Crimson',
  'Vortex', 'Phantom', 'Alpha', 'Delta',
];

const CALLSIGN_NOUNS = [
  'Euler', 'Gauss', 'Striker', 'Viper', 'Hawk', 'Knight', 'Titan', 'Spark',
  'Fox', 'Raven', 'Falcon', 'Byte', 'Prism', 'Cipher', 'Drifter', 'Breaker',
  'Blade', 'Pilot', 'Warden', 'Comet',
];

export function generateSafeCallsign() {
  const adj = CALLSIGN_ADJECTIVES[Math.floor(Math.random() * CALLSIGN_ADJECTIVES.length)];
  const noun = CALLSIGN_NOUNS[Math.floor(Math.random() * CALLSIGN_NOUNS.length)];
  const num = Math.floor(10 + Math.random() * 89);
  return `${adj}${noun}${num}`;
}

export function normalizeMathText(val) {
  let s = String(val ?? '')
    .trim()
    .toLowerCase()
    .replace(/−|–|—/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/\$/g, '')
    .replace(/degrees?|°/g, '')
    .replace(/\s+/g, '');

  // Strip common leading variable assignments like "x=" or "y=" if comparing values
  return s;
}

export function tryParseNumeric(raw) {
  const s = normalizeMathText(raw)
    .replace(/^[a-z]=/, '')
    .replace(/,/g, '')
    .replace(/%$/, '');
  if (!s) return null;

  // Handle fraction a/b
  const fracMatch = s.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (den !== 0 && Number.isFinite(num) && Number.isFinite(den)) {
      return num / den;
    }
  }

  // Handle simple number
  if (/^-?\d*\.?\d+$/.test(s)) {
    const n = Number(s);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

export function checkTypedAnswer(userInput, acceptedAnswers = []) {
  const normUser = normalizeMathText(userInput);
  if (!normUser) return false;
  const userNoVar = normUser.replace(/^[a-z]=/, '');
  const userNum = tryParseNumeric(userInput);

  for (const ans of acceptedAnswers) {
    const normAns = normalizeMathText(ans);
    if (!normAns) continue;
    const ansNoVar = normAns.replace(/^[a-z]=/, '');

    if (normUser === normAns || userNoVar === ansNoVar) {
      return true;
    }

    const ansNum = tryParseNumeric(ans);
    if (userNum !== null && ansNum !== null) {
      const tol = Math.max(0.01, Math.abs(ansNum) * 0.005);
      if (Math.abs(userNum - ansNum) <= tol) {
        return true;
      }
    }
  }
  return false;
}
