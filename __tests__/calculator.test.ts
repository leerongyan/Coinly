import { appendKeypadKey, evaluateKeypadExpression, hasPendingOperator } from '@/src/utils/calculator';
import { formatCents, parseYuanStringToCents, yuanToCents } from '@/src/utils/currency';

describe('calculator & currency utils', () => {
  test('evaluates +/- arithmetic accurately without float drift', () => {
    expect(evaluateKeypadExpression('0.1+0.2')).toBe(0.3);
    expect(evaluateKeypadExpression('32.5+12-4.5')).toBe(40);
    expect(evaluateKeypadExpression('100+')).toBe(100);
    expect(evaluateKeypadExpression('')).toBe(0);
  });

  test('detects pending operators correctly', () => {
    expect(hasPendingOperator('12+5')).toBe(true);
    expect(hasPendingOperator('12.5-')).toBe(true);
    expect(hasPendingOperator('12.5')).toBe(false);
    expect(hasPendingOperator('-12.5')).toBe(false);
  });

  test('appends keypad keys cleanly', () => {
    let expr = '0';
    expr = appendKeypadKey(expr, '3');
    expr = appendKeypadKey(expr, '2');
    expr = appendKeypadKey(expr, '.');
    expr = appendKeypadKey(expr, '5');
    expr = appendKeypadKey(expr, '+');
    expr = appendKeypadKey(expr, '8');
    expect(expr).toBe('32.5+8');
    expect(appendKeypadKey('12.34', '5')).toBe('12.34'); // max 2 decimals
    expect(appendKeypadKey('12+', '-')).toBe('12-'); // replace operator
    expect(appendKeypadKey('5', 'DEL')).toBe('0');
  });

  test('formats and parses cents correctly', () => {
    expect(yuanToCents(19.99)).toBe(1999);
    expect(parseYuanStringToCents('¥1,234.56')).toBe(123456);
    expect(formatCents(123456)).toBe('¥1,234.56');
    expect(formatCents(-500, { showSign: true })).toBe('-¥5.00');
    expect(formatCents(500, { showSign: true })).toBe('+¥5.00');
    expect(formatCents(500, { hidden: true })).toBe('¥****');
  });
});
