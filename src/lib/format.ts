type Numeric = number | null | undefined;

export const EMPTY_VALUE = '—';

const LOCALE = 'en-US';
const SUBSCRIPT_DIGITS = '₀₁₂₃₄₅₆₇₈₉';
const SUBSCRIPT_THRESHOLD = 1e-4;

const usd = (options: Intl.NumberFormatOptions = {}) =>
  new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: 'USD',
    ...options,
  });

const formatters = {
  usd: usd({ minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  usdSmall: usd({ minimumSignificantDigits: 2, maximumSignificantDigits: 4 }),
  usdPlainSmall: usd({ maximumSignificantDigits: 4 }),
  usdCompact: usd({ notation: 'compact', maximumFractionDigits: 2 }),
  significant: new Intl.NumberFormat(LOCALE, { maximumSignificantDigits: 4 }),
  precise: new Intl.NumberFormat(LOCALE, { maximumSignificantDigits: 6 }),
  ratio: new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 4 }),
  integer: new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 }),
  decimal: new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 }),
  compact: new Intl.NumberFormat(LOCALE, {
    notation: 'compact',
    maximumFractionDigits: 2,
  }),
  percent: new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }),
  compactPercent: new Intl.NumberFormat(LOCALE, {
    notation: 'compact',
    maximumFractionDigits: 2,
  }),
  signedPercent: new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: 'exceptZero',
  }),
  signedCompactPercent: new Intl.NumberFormat(LOCALE, {
    notation: 'compact',
    maximumFractionDigits: 2,
    signDisplay: 'exceptZero',
  }),
  date: new Intl.DateTimeFormat(LOCALE, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }),
  dateTime: new Intl.DateTimeFormat(LOCALE, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
    timeZoneName: 'short',
  }),
};

export const isFiniteNumber = (value: Numeric): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const normalizeZero = (value: number) => (value === 0 ? 0 : value);

const toSubscript = (value: number) =>
  String(value).replace(/\d/g, (digit) => SUBSCRIPT_DIGITS[Number(digit)]!);

const subscriptDecimal = (abs: number): string | null => {
  const [mantissa = '0', exponent = '0'] = abs.toExponential(3).split('e');
  const zeros = -Number(exponent) - 1;
  // Values like 0.000099999 round to 1.000e-4 (zeros === 3), which belongs in
  // standard decimal notation rather than subscript notation.
  if (zeros < 4) return null;
  const digits = mantissa.replace('.', '').replace(/0+$/, '');
  return `0.0${toSubscript(zeros)}${digits}`;
};

export const formatPrice = (value: Numeric) => {
  if (!isFiniteNumber(value)) return EMPTY_VALUE;

  const clean = normalizeZero(value);
  const abs = Math.abs(clean);
  const sign = clean < 0 ? '-' : '';

  if (abs === 0 || abs >= 1) return formatters.usd.format(clean);
  if (abs < SUBSCRIPT_THRESHOLD) {
    const sub = subscriptDecimal(abs);
    if (sub) return `${sign}$${sub}`;
  }
  return formatters.usdSmall.format(clean);
};

export const formatTokenPrice = (value: Numeric) => {
  if (!isFiniteNumber(value)) return EMPTY_VALUE;

  const clean = normalizeZero(value);
  const abs = Math.abs(clean);
  if (abs >= 1e9) return formatters.compact.format(clean);
  if (abs > 0 && abs < SUBSCRIPT_THRESHOLD) {
    const sub = subscriptDecimal(abs);
    if (sub) return `${clean < 0 ? '-' : ''}${sub}`;
  }
  return formatters.precise.format(clean);
};

export const formatPricePlain = (value: Numeric) => {
  if (!isFiniteNumber(value)) return EMPTY_VALUE;
  const clean = normalizeZero(value);
  const abs = Math.abs(clean);
  return abs === 0 || abs >= 1
    ? formatters.usd.format(clean)
    : formatters.usdPlainSmall.format(clean);
};

export const formatUsd = (value: Numeric) => {
  if (!isFiniteNumber(value)) return EMPTY_VALUE;
  const clean = Math.abs(value) < 0.005 ? 0 : value;
  return formatters.usd.format(clean);
};

export const formatCompactUsd = (value: Numeric) =>
  isFiniteNumber(value)
    ? formatters.usdCompact.format(normalizeZero(value))
    : EMPTY_VALUE;

export const formatInteger = (value: Numeric) =>
  isFiniteNumber(value)
    ? formatters.integer.format(normalizeZero(value))
    : EMPTY_VALUE;

export const formatDecimal = (value: Numeric) =>
  isFiniteNumber(value)
    ? formatters.decimal.format(normalizeZero(value))
    : EMPTY_VALUE;

export const formatCompact = (value: Numeric) =>
  isFiniteNumber(value)
    ? formatters.compact.format(normalizeZero(value))
    : EMPTY_VALUE;

export const formatBtc = (value: Numeric) =>
  isFiniteNumber(value)
    ? `${formatters.compact.format(normalizeZero(value))} BTC`
    : EMPTY_VALUE;

export const formatBtcUsdEstimate = (value: Numeric, rate: Numeric) =>
  isFiniteNumber(value) && isFiniteNumber(rate)
    ? `≈ ${formatCompactUsd(value * rate)}`
    : null;

export const formatTokenAmount = (value: Numeric) => {
  if (!isFiniteNumber(value)) return EMPTY_VALUE;
  const clean = normalizeZero(value);
  const abs = Math.abs(clean);
  if (abs >= 1e6) return formatters.compact.format(clean);
  if (abs >= 1 || abs === 0) return formatters.decimal.format(clean);
  return formatters.significant.format(clean);
};

export const formatPercent = (value: Numeric, { signed = false } = {}) => {
  if (!isFiniteNumber(value)) return EMPTY_VALUE;
  const clean = Math.abs(value) < 0.005 ? 0 : value;
  if (Math.abs(clean) >= 10_000) {
    const formatter = signed
      ? formatters.signedCompactPercent
      : formatters.compactPercent;
    return `${formatter.format(clean)}%`;
  }
  const formatter = signed ? formatters.signedPercent : formatters.percent;
  return `${formatter.format(clean)}%`;
};

export const formatFeeTier = (percent: Numeric) =>
  isFiniteNumber(percent)
    ? `${formatters.ratio.format(normalizeZero(percent))}%`
    : EMPTY_VALUE;

export const formatRatio = (value: Numeric) => {
  if (!isFiniteNumber(value)) return EMPTY_VALUE;
  const clean = normalizeZero(value);
  if (Math.abs(clean) >= 10_000) return formatters.compact.format(clean);
  return formatters.ratio.format(clean);
};

const toDate = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === '') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const parseTimestamp = (value: string | null | undefined) => {
  if (!value) return undefined;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : undefined;
};

export const formatDate = (value: string | number | null | undefined) => {
  const date = toDate(value);
  return date ? formatters.date.format(date) : EMPTY_VALUE;
};

export const formatDateTime = (value: string | number | null | undefined) => {
  const date = toDate(value);
  return date ? formatters.dateTime.format(date) : EMPTY_VALUE;
};

const RELATIVE_UNITS = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['week', 604_800],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
  ['second', 1],
] as const satisfies [Intl.RelativeTimeFormatUnit, number][];

const AGE_SUFFIXES: Record<(typeof RELATIVE_UNITS)[number][0], string> = {
  year: 'y',
  month: 'mo',
  week: 'w',
  day: 'd',
  hour: 'h',
  minute: 'm',
  second: 's',
};

const relativeFormatter = new Intl.RelativeTimeFormat(LOCALE, {
  numeric: 'auto',
  style: 'short',
});

export const formatRelativeTime = (
  value: string | number | null | undefined,
  now: number,
) => {
  const date = toDate(value);
  if (!date) return EMPTY_VALUE;

  const seconds = Math.min(0, Math.trunc((date.getTime() - now) / 1_000));
  const abs = -seconds;
  const [unit, size] =
    RELATIVE_UNITS.find(([, size]) => abs >= size) ?? RELATIVE_UNITS.at(-1)!;

  return relativeFormatter.format(Math.trunc(seconds / size), unit);
};

export const formatAge = (
  value: string | number | null | undefined,
  now: number,
) => {
  const date = toDate(value);
  if (!date) return EMPTY_VALUE;

  const seconds = Math.max(0, Math.floor((now - date.getTime()) / 1_000));
  const [unit, size] =
    RELATIVE_UNITS.find(([, size]) => seconds >= size) ??
    RELATIVE_UNITS.at(-1)!;
  const amount = Math.floor(seconds / size);

  return `${amount}${AGE_SUFFIXES[unit]}`;
};

export const shortenAddress = (address: string, visible = 4) =>
  address.length <= visible * 2 + 3
    ? address
    : `${address.slice(0, visible + (address.startsWith('0x') ? 2 : 0))}…${address.slice(-visible)}`;

export const hostnameLabel = (href: string) => {
  try {
    return new URL(href).hostname.replace(/^www\./, '');
  } catch {
    return href;
  }
};
