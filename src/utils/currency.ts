export function yuanToCents(yuan: number): number {
  if (!Number.isFinite(yuan)) return 0;
  return Math.round(yuan * 100);
}

export function centsToYuan(cents: number): number {
  if (!Number.isFinite(cents)) return 0;
  return cents / 100;
}

export function parseYuanStringToCents(input: string): number {
  const cleaned = input.replace(/[,，￥¥\s]/g, '').trim();
  if (!cleaned) return 0;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export interface FormatCentsOptions {
  showSymbol?: boolean;
  showSign?: boolean;
  hidden?: boolean;
  currencySymbol?: string;
}

export function formatCents(cents: number, options: FormatCentsOptions = {}): string {
  const {
    showSymbol = true,
    showSign = false,
    hidden = false,
    currencySymbol = '¥',
  } = options;

  if (hidden) {
    return showSymbol ? `${currencySymbol}****` : '****';
  }

  const absCents = Math.abs(Math.round(cents));
  const yuanStr = (absCents / 100).toFixed(2);
  const [intPart, decPart] = yuanStr.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const prefix = cents < 0 ? '-' : showSign && cents > 0 ? '+' : '';
  const sym = showSymbol ? currencySymbol : '';
  return `${prefix}${sym}${formattedInt}.${decPart}`;
}

export function formatCentsPlain(cents: number): string {
  return (Math.round(cents) / 100).toFixed(2);
}
