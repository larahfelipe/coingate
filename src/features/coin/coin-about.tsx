import { ExpandableText } from '@/components/data/expandable-text';
import { Section } from '@/components/data/section';
import { EMPTY_VALUE, formatDate } from '@/lib/format';
import { SOURCES } from '@/lib/site';
import { type CoinDetail } from '@/types';

export function CoinAbout({ coin }: { coin: CoinDetail }) {
  const genesis = coin.genesisDate ? formatDate(coin.genesisDate) : null;
  const facts = [
    {
      label: 'Genesis date',
      value: genesis && genesis !== EMPTY_VALUE ? genesis : null,
    },
    { label: 'Hashing algorithm', value: coin.hashingAlgorithm },
  ].filter((fact): fact is { label: string; value: string } => !!fact.value);

  if (!coin.description && !facts.length) return null;

  return (
    <Section
      title={`About ${coin.name}`}
      source={{ name: 'CoinGecko', href: SOURCES.CoinGecko.coin(coin.id) }}
    >
      <div className="flex flex-col gap-5">
        {coin.description && <ExpandableText text={coin.description} />}

        {facts.length > 0 && (
          <dl className="flex flex-wrap gap-x-8 gap-y-3 text-sm">
            {facts.map((fact) => (
              <div key={fact.label} className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">{fact.label}</dt>

                <dd className="font-medium">{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </Section>
  );
}
