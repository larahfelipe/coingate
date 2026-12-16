import {
  currentPrice,
  fullRange,
  type PoolMath,
  snapRange,
  type TickRange,
  type ValueScenario,
  valueScenarios,
} from './liquidity-math';

export type ScenarioRow = ValueScenario & { label?: string };

export type RangePreset = '1' | '5' | '10' | '25' | '50' | 'full' | 'custom';
export type VolumeBasis = '24h' | '7d';
export type Volume7dStatus = 'ok' | 'too-new' | 'unavailable';
export type Horizon = '7' | '30' | '90' | '365';

export const DEPOSIT_PRESETS = [
  { value: '500', label: '$500' },
  { value: '1000', label: '$1K' },
  { value: '5000', label: '$5K' },
  { value: '10000', label: '$10K' },
] as const;

export const RANGE_PRESETS = [
  { id: '1', label: '±1%' },
  { id: '5', label: '±5%' },
  { id: '10', label: '±10%' },
  { id: '25', label: '±25%' },
  { id: '50', label: '±50%' },
  { id: 'full', label: 'Full' },
] as const satisfies readonly { id: RangePreset; label: string }[];

export const HORIZONS = [
  { id: '7', label: '7d' },
  { id: '30', label: '30d' },
  { id: '90', label: '90d' },
  { id: '365', label: '1y' },
] as const satisfies readonly { id: Horizon; label: string }[];

export const HORIZON_LABELS: Record<Horizon, string> = {
  '7': '7 days',
  '30': '30 days',
  '90': '90 days',
  '365': '1 year',
};

export const VOLUME_BASIS_OPTIONS = [
  { id: '7d', label: '7-day average' },
  { id: '24h', label: 'Last 24h' },
] as const satisfies readonly { id: VolumeBasis; label: string }[];

export const DEFAULT_DEPOSIT = '1000';
export const DEFAULT_PRESET: RangePreset = '10';
export const DEFAULT_HORIZON: Horizon = '30';
export const MIN_DEPOSIT = 0.01;
export const MAX_DEPOSIT = 1e12;
export const LOW_TIME_IN_RANGE = 50;

const PRICE_MOVES = [-50, -25, -10, 0, 10, 25, 50];
const GROUPED_NUMBER_PATTERN = /^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/;
const DECIMAL_COMMA_PATTERN = /^\d+,\d+$/;
const PLAIN_NUMBER_PATTERN = /^(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/;

export type ParsedNumberResult =
  | { ok: true; value: number }
  | { ok: false; reason: 'empty' | 'comma-decimal' | 'invalid' };

export const parseNumericInput = (text: string): ParsedNumberResult => {
  const cleaned = text.trim().replace(/^\$/, '').replace(/\s+/g, '');
  if (!cleaned) return { ok: false, reason: 'empty' };

  if (GROUPED_NUMBER_PATTERN.test(cleaned)) {
    const parsed = Number(cleaned.replace(/,/g, ''));
    return Number.isFinite(parsed)
      ? { ok: true, value: parsed }
      : { ok: false, reason: 'invalid' };
  }

  if (DECIMAL_COMMA_PATTERN.test(cleaned)) {
    return { ok: false, reason: 'comma-decimal' };
  }

  if (!PLAIN_NUMBER_PATTERN.test(cleaned)) {
    return { ok: false, reason: 'invalid' };
  }

  const parsed = Number(cleaned);
  return Number.isFinite(parsed)
    ? { ok: true, value: parsed }
    : { ok: false, reason: 'invalid' };
};

export const validateDeposit = (
  text: string,
): { value: number | null; error: string | null } => {
  const parsed = parseNumericInput(text);
  if (!parsed.ok) {
    if (parsed.reason === 'empty') {
      return { value: null, error: 'Enter a deposit amount in USD.' };
    }
    if (parsed.reason === 'comma-decimal') {
      return {
        value: null,
        error: 'Use a dot (.) for decimals, e.g. 1000.50.',
      };
    }
    return { value: null, error: 'Enter a valid positive amount.' };
  }
  if (parsed.value <= 0) {
    return { value: null, error: 'Deposit must be greater than $0.' };
  }
  if (parsed.value < MIN_DEPOSIT) {
    return { value: null, error: 'Deposit must be at least $0.01.' };
  }
  if (parsed.value > MAX_DEPOSIT) {
    return { value: null, error: 'Deposit cannot exceed $1T.' };
  }
  return { value: parsed.value, error: null };
};

export type BoundsValidation = {
  range: TickRange | null;
  lowerInvalid: boolean;
  upperInvalid: boolean;
  error: string | null;
};

export const validateRange = (
  lowerText: string,
  upperText: string,
  preset: RangePreset,
  pool: PoolMath,
): BoundsValidation => {
  if (preset === 'full') {
    return {
      range: fullRange(pool),
      lowerInvalid: false,
      upperInvalid: false,
      error: null,
    };
  }

  const lower = parseNumericInput(lowerText);
  const upper = parseNumericInput(upperText);

  if (!lower.ok && lower.reason === 'comma-decimal') {
    return {
      range: null,
      lowerInvalid: true,
      upperInvalid: false,
      error: 'Use a dot (.) for decimals in min price.',
    };
  }
  if (!upper.ok && upper.reason === 'comma-decimal') {
    return {
      range: null,
      lowerInvalid: false,
      upperInvalid: true,
      error: 'Use a dot (.) for decimals in max price.',
    };
  }

  const lowerBad = !lower.ok || lower.value <= 0;
  const upperBad = !upper.ok || upper.value <= 0;

  if (lowerBad || upperBad) {
    return {
      range: null,
      lowerInvalid: lowerBad,
      upperInvalid: upperBad,
      error:
        lowerBad && upperBad
          ? 'Enter positive min and max prices.'
          : lowerBad
            ? 'Min price must be greater than 0.'
            : 'Max price must be greater than 0.',
    };
  }

  if (lower.value >= upper.value) {
    return {
      range: null,
      lowerInvalid: true,
      upperInvalid: true,
      error: 'Min price must be lower than max price.',
    };
  }

  const snapped = snapRange(lower.value, upper.value, pool);
  return {
    range: snapped,
    lowerInvalid: !snapped,
    upperInvalid: !snapped,
    error: snapped ? null : 'Enter a valid min and max price range.',
  };
};

export const toInput = (value: number) =>
  value.toLocaleString('en-US', {
    maximumSignificantDigits: 6,
    useGrouping: false,
  });

export const presetRange = (
  preset: RangePreset,
  pool: PoolMath,
): TickRange | null => {
  if (preset === 'full') return fullRange(pool);
  if (preset === 'custom') return null;
  const price = currentPrice(pool);
  const width = Number(preset) / 100;
  return snapRange(price * (1 - width), price * (1 + width), pool);
};

export const scenarioRows = (
  pool: PoolMath,
  range: TickRange,
  liquidity: number,
  quoteUsd: number,
): ScenarioRow[] => {
  const price = currentPrice(pool);
  const bounds = range.isFullRange
    ? []
    : [
        { label: 'Min price', change: (range.lowerPrice / price - 1) * 100 },
        { label: 'Max price', change: (range.upperPrice / price - 1) * 100 },
      ].filter(({ change }) => change > -99 && change < 1_000);

  // Always preserve the 0% current-price baseline unless a bound is exactly 0%.
  const moves = PRICE_MOVES.filter((move) =>
    move === 0
      ? bounds.every(({ change }) => Math.abs(change) > 1e-6)
      : bounds.every(({ change }) => Math.abs(change - move) >= 0.5),
  );
  const labels = new Map(bounds.map(({ label, change }) => [change, label]));
  const changes = [...moves, ...labels.keys()].sort((a, b) => a - b);

  return valueScenarios(pool, range, liquidity, quoteUsd, changes).map(
    (row) => ({ ...row, label: labels.get(row.priceChange) }),
  );
};
