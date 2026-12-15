import Link from 'next/link';

import { Compass } from 'lucide-react';

import { EmptyState } from '@/components/data/states';
import { Button } from '@/components/ui';

export default function NotFound() {
  return (
    <EmptyState
      as="h1"
      icon={Compass}
      className="py-28"
      title="Page not found"
      description="The asset, pool or page you are looking for does not exist or is no longer listed by the data provider."
      action={
        <Button asChild variant="outline" size="sm">
          <Link href="/coins">Back to markets</Link>
        </Button>
      }
    />
  );
}
