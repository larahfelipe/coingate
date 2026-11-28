import { useId } from 'react';

import { cn } from '@/lib/utils';

type SparklineProps = {
  data: number[];
  width?: number;
  height?: number;
  className?: string;
  label?: string;
};

const MAX_POINTS = 84;

const downsample = (data: number[]) => {
  if (data.length <= MAX_POINTS) return data;
  const step = (data.length - 1) / (MAX_POINTS - 1);
  return Array.from(
    { length: MAX_POINTS },
    (_, index) => data[Math.round(index * step)]!,
  );
};

export function Sparkline({
  data,
  width = 128,
  height = 40,
  className,
  label,
}: SparklineProps) {
  const gradientId = useId();
  const points = downsample(data);

  if (points.length < 2) {
    return <span className="text-muted-foreground">—</span>;
  }

  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const padding = 2;
  const coordinates = points.map((value, index) => [
    (index / (points.length - 1)) * width,
    padding + (1 - (value - min) / range) * (height - padding * 2),
  ]);
  const line = coordinates
    .map(
      ([x, y], index) =>
        `${index ? 'L' : 'M'}${x!.toFixed(2)} ${y!.toFixed(2)}`,
    )
    .join(' ');
  const isUp = points.at(-1)! >= points[0]!;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        isUp ? 'text-up' : 'text-down',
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
        d={`${line} L${width} ${height} L0 ${height} Z`}
        fill={`url(#${gradientId})`}
      />

      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
