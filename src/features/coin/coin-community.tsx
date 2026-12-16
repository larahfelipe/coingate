import { Section } from '@/components/data/section';
import { isFiniteNumber } from '@/lib/format';
import { SOURCES } from '@/lib/site';
import { type CoinDetail } from '@/types';

export function CoinCommunity({ coin }: { coin: CoinDetail }) {
  const rawUp = coin.sentimentUpPercentage;
  if (!isFiniteNumber(rawUp)) return null;
  const up = Math.round(Math.min(100, Math.max(0, rawUp)));
  const down = 100 - up;

  return (
    <Section
      title="Community sentiment"
      description="Share of bullish and bearish votes from CoinGecko users"
      source={{ name: 'CoinGecko', href: SOURCES.CoinGecko.coin(coin.id) }}
      contentClassName="pt-3"
    >
      <div className="flex flex-col gap-2">
        <div className="flex justify-between text-sm font-medium tabular">
          <span className="text-up">{`${up}% bullish`}</span>

          <span className="text-down">{`${down}% bearish`}</span>
        </div>

        <div
          role="img"
          aria-label={`${up}% of votes are bullish and ${down}% are bearish`}
          className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-muted"
        >
          {up > 0 && <div className="bg-up" style={{ flexGrow: up }} />}

          {down > 0 && <div className="bg-down" style={{ flexGrow: down }} />}
        </div>
      </div>
    </Section>
  );
}
