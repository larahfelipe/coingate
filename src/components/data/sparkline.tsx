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
    if (points.length < 2) return null;

    let min = Infinity;
    let max = -Infinity;
    for (const value of points) {
      if (value < min) min = value;
      if (value > max) max = value;
    }

    const range = max - min || 1;
    const padding = 2;
    const span = height - padding * 2;
    const lastIndex = points.length - 1;
    const parts: string[] = [];

    for (let index = 0; index < points.length; index++) {
      const x = (index / lastIndex) * width;
      const y = padding + (1 - (points[index]! - min) / range) * span;
      parts.push(`${index ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`);
    }

    return {
      line: parts.join(' '),
      isUp: points[lastIndex]! >= points[0]!,
    };
  }, [points, width, height]);

  if (!geometry) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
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
