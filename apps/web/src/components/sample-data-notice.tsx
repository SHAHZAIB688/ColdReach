import { FlaskConical } from 'lucide-react';

import { Badge } from '@/components/ui';

export function SampleDataNotice({ feature }: { feature: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300">
      <div className="flex items-center gap-2">
        <FlaskConical className="h-4 w-4 shrink-0" />
        <span>
          <strong>Development sample data:</strong> {feature} metrics and records
          shown below are static placeholders until the corresponding backend
          endpoints are implemented.
        </span>
      </div>
      <Badge variant="warning">Sample Preview</Badge>
    </div>
  );
}
