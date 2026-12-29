import type { Question } from '../types';

export function normalizeMathText(val: string): string {
  return String(val ?? '')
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
}

export function tryParseNumeric(raw: string): number | null {
  const s = normalizeMathText(raw)
    .replace(/^[a-z]=/, '')
    .replace(/,/g, '')
    .replace(/%$/, '');
  if (!s) return null;

  const fracMatch = s.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (den !== 0 && Number.isFinite(num) && Number.isFinite(den)) {
      return num / den;
    }
  }

  if (/^-?\d*\.?\d+$/.test(s)) {
    const n = Number(s);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

export function checkTypedAnswer(userInput: string, acceptedAnswers: string[]): boolean {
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

export function getDisplayCorrectAnswer(q: Question): string {
  if (q.type === 'mcq' && q.options[q.correctOption]) {
    return q.options[q.correctOption];
  }
  if (q.acceptedAnswers && q.acceptedAnswers.length > 0) {
    return q.acceptedAnswers[0];
  }
  return '';
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Smart question deck: avoids immediate repeats and re-inserts missed questions 3-4 draws later
export class QuestionDeck {
  private source: Question[];
  private queue: Question[] = [];
  private lastId: string | null = null;

  constructor(questions: Question[]) {
    this.source = questions.length > 0 ? [...questions] : [];
    this.refill();
  }

  private refill() {
    const nextBatch = shuffle(this.source);
    if (nextBatch.length > 1 && nextBatch[0].id === this.lastId) {
      [nextBatch[0], nextBatch[1]] = [nextBatch[1], nextBatch[0]];
    }
    this.queue.push(...nextBatch);
  }

  public draw(): Question {
    if (this.queue.length === 0) {
      this.refill();
    }
    const q = this.queue.shift()!;
    this.lastId = q.id;
    return q;
  }

  public requeueMissed(q: Question) {
    if (this.source.length <= 2) return;
    // Re-insert 3 cards ahead so the student gets another shot at mastery
    const pos = Math.min(3, this.queue.length);
    this.queue.splice(pos, 0, q);
  }
}
