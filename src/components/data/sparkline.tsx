import { memo, useId, useMemo } from 'react';

import { cn } from '@/lib/utils';

type SparklineProps = {
  data: number[];
  width?: number;
  height?: number;
  className?: string;
  label?: string;
};

export const Sparkline = memo(function Sparkline({
  data: points,
  width = 128,
  height = 40,
  className,
  label,
}: SparklineProps) {
  const gradientId = useId();

  const geometry = useMemo(() => {
    const valid = points.filter((value) => Number.isFinite(value));
    if (valid.length < 2) return null;

    let min = Infinity;
    let max = -Infinity;
    for (const value of valid) {
      if (value < min) min = value;
      if (value > max) max = value;
    }

    const rawRange = max - min;
    const range = Number.isFinite(rawRange) && rawRange > 0 ? rawRange : 1;
    const padding = 2;
    const span = height - padding * 2;
    const lastIndex = valid.length - 1;
    const parts: string[] = [];

    for (let index = 0; index < valid.length; index++) {
      const x = (index / lastIndex) * width;
      const offset = Number.isFinite(rawRange)
        ? (valid[index]! - min) / range
        : 0.5;
      const y = padding + (1 - offset) * span;
      parts.push(`${index ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`);
    }

    const first = valid[0]!;
    const last = valid[lastIndex]!;
    const direction = last > first ? 'up' : last < first ? 'down' : 'flat';

    return {
      line: parts.join(' '),
      isUp: last >= first,
      direction,
    };
  }, [points, width, height]);

  if (!geometry) {
    return <span className="text-muted-foreground">—</span>;
  }

  const accessibleLabel = label
    ? `${label} (${geometry.direction})`
    : undefined;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      role={accessibleLabel ? 'img' : undefined}
      aria-label={accessibleLabel}
      aria-hidden={accessibleLabel ? undefined : true}
      className={cn(
        geometry.isUp ? 'text-up' : 'text-down',
        'overflow-visible',
        className,
      )}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.18" />

          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>

      <path
        d={`${geometry.line} L${width} ${height} L0 ${height} Z`}
        fill={`url(#${gradientId})`}
      />

      <path
        d={geometry.line}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
});
