/**
 * Evaluates a simple +/- arithmetic expression from the bookkeeping keypad.
 * Examples: "35.5+12-4.5" -> 43, "100+" -> 100, "" -> 0
 */
export function evaluateKeypadExpression(expr: string): number {
  const normalized = expr.replace(/\s+/g, '');
  if (!normalized) return 0;

  // Split by + and - while keeping signs
  const tokens = normalized.match(/[+-]?[^+-]+/g);
  if (!tokens) return 0;

  let totalCents = 0;
  for (const token of tokens) {
    if (token === '+' || token === '-') continue;
    const val = Number(token);
    if (!Number.isFinite(val)) continue;
    totalCents += Math.round(val * 100);
  }
  return totalCents / 100;
}

export function hasPendingOperator(expr: string): boolean {
  const trimmed = expr.trim();
  if (!trimmed) return false;
  // Contains an infix + or - beyond an optional leading sign
  return /[0-9.][+-]/.test(trimmed);
}

export function appendKeypadKey(current: string, key: string): string {
  if (key === 'AC') return '0';
  if (key === 'DEL') {
    if (current.length <= 1) return '0';
    const next = current.slice(0, -1);
    return next === '' || next === '-' ? '0' : next;
  }

  if (key === '+' || key === '-') {
    if (!current || current === '0') {
      return current || '0';
    }
    const lastChar = current[current.length - 1];
    if (lastChar === '+' || lastChar === '-') {
      return current.slice(0, -1) + key;
    }
    if (lastChar === '.') {
      return current.slice(0, -1) + key;
    }
    return current + key;
  }

  if (key === '.') {
    // Get current number segment after last + or -
    const parts = current.split(/[+-]/);
    const activePart = parts[parts.length - 1] ?? '';
    if (activePart.includes('.')) return current;
    if (activePart === '') return current + '0.';
    return current + '.';
  }

  // Digit 0-9
  if (!/^\d$/.test(key)) return current;

  const parts = current.split(/[+-]/);
  const activePart = parts[parts.length - 1] ?? '';
  // Limit decimal places to 2
  const dotIdx = activePart.indexOf('.');
  if (dotIdx !== -1 && activePart.length - dotIdx > 2) {
    return current;
  }

  if (current === '0') {
    return key;
  }

  // Prevent leading zero in second operand e.g. "12+0" -> "12+5"
  if (activePart === '0') {
    return current.slice(0, -1) + key;
  }

  // Max reasonable length guard
  if (current.length >= 24) return current;
  return current + key;
}
