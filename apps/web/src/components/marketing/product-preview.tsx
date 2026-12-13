import { Mail, Megaphone, Reply, Users } from 'lucide-react';

const kpis = [
  { label: 'Total leads', value: '128', tintClass: 'm-tint-indigo', icon: Users },
  { label: 'Active campaigns', value: '2', tintClass: 'm-tint-violet', icon: Megaphone },
  { label: 'Emails sent', value: '640', tintClass: 'm-tint-cyan', icon: Mail },
  { label: 'Reply rate', value: '4.2%', tintClass: 'm-tint-amber', icon: Reply },
];

const bars = [36, 52, 44, 70, 58, 84, 66];

export function DemoDashboardPreview() {
  return (
    <div className="m-float relative min-w-0">
      <div className="rounded-[28px] border border-white/80 bg-surface p-3 shadow-[0_24px_60px_rgb(79_70_229_/_0.16)] sm:p-4 dark:border-border">
        <div className="flex items-center justify-between gap-3 border-b border-border px-2 pb-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">Workspace overview</p>
            <p className="text-xs text-muted-foreground">Illustrative campaign snapshot</p>
          </div>
          <span className="m-tint-amber shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold text-[#C2410C] dark:text-[#fdba74]">
            Demo data
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {kpis.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className={`min-w-0 rounded-2xl border border-border p-3 ${item.tintClass}`}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface text-accent shadow-sm">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <p className="mt-2 truncate text-[11px] font-medium text-muted-foreground">{item.label}</p>
                <p className="text-lg font-semibold tracking-tight text-foreground tabular-nums">
                  {item.value}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-3 rounded-2xl border border-border bg-background p-3">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-foreground">Campaign performance</span>
            <span className="text-muted-foreground">Sample week</span>
          </div>
          <svg viewBox="0 0 280 90" className="h-24 w-full" role="img" aria-label="Sample activity chart">
            <defs>
              <linearGradient id="m-bar" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7C3AED" />
                <stop offset="100%" stopColor="#06B6D4" />
              </linearGradient>
            </defs>
            {[20, 45, 70].map((y) => (
              <line key={y} x1="0" y1={y} x2="280" y2={y} stroke="#E2E8F0" strokeDasharray="3 4" />
            ))}
            {bars.map((height, index) => (
              <rect
                key={height}
                x={14 + index * 38}
                y={86 - height}
                width="18"
                height={height}
                rx="6"
                fill="url(#m-bar)"
              />
            ))}
          </svg>
        </div>

        <div className="mt-3 space-y-2">
          <p className="px-1 text-xs font-medium text-muted-foreground">Recent campaign activity</p>
          {[
            ['Intro sequence', '186 sent · 9 replies'],
            ['Day-3 follow-up', '64 sent · 3 replies'],
          ].map(([name, meta]) => (
            <div
              key={name}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3 py-2"
            >
              <span className="truncate text-sm font-medium text-foreground">{name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{meta}</span>
            </div>
          ))}
        </div>
        <p className="px-1 pt-3 text-[11px] leading-5 text-muted-foreground">
          These figures are illustrative. They are not measurements from a customer account.
        </p>
      </div>
    </div>
  );
}

export function LeadTablePreview() {
  const rows = [
    ['Avery Cole', 'Northwind', 'New'],
    ['Jordan Hale', 'Harbor Co', 'Contacted'],
    ['Riley Chen', 'Lumen', 'Replied'],
  ];
  return (
    <div className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <p className="text-sm font-semibold">Leads</p>
        <span className="m-tint-amber rounded-full px-2 py-0.5 text-[11px] font-semibold text-[#C2410C] dark:text-[#fdba74]">
          Demo data
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[280px] text-left text-sm">
          <thead className="bg-background text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2 font-medium">Name</th>
              <th className="px-4 py-2 font-medium">Company</th>
              <th className="px-4 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row[0]} className="border-t border-border">
                {row.map((cell) => (
                  <td key={cell} className="px-4 py-2.5 text-foreground">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SequencePreview() {
  return (
    <div className="min-w-0 space-y-2 rounded-2xl border border-border bg-surface p-4 shadow-card">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">Sequence</p>
        <span className="m-tint-amber rounded-full px-2 py-0.5 text-[11px] font-semibold text-[#C2410C] dark:text-[#fdba74]">
          Demo data
        </span>
      </div>
      {[
        ['Step 1', 'Introduction', 'Send now'],
        ['Step 2', 'Follow-up', 'Wait 3 days'],
      ].map(([step, title, delay]) => (
        <div key={step} className="m-tint-violet rounded-xl px-3 py-3">
          <p className="text-xs font-semibold text-accent-violet">{step}</p>
          <p className="text-sm font-medium text-foreground">{title}</p>
          <p className="text-xs text-muted-foreground">{delay}</p>
        </div>
      ))}
    </div>
  );
}

export function AccountPreview() {
  return (
    <div className="min-w-0 space-y-2 rounded-2xl border border-border bg-surface p-4 shadow-card">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">Email accounts</p>
        <span className="m-tint-amber rounded-full px-2 py-0.5 text-[11px] font-semibold text-[#C2410C] dark:text-[#fdba74]">
          Demo data
        </span>
      </div>
      {[
        ['Gmail', 'Connected'],
        ['Microsoft', 'Available to connect'],
        ['SMTP', 'Credentials encrypted'],
      ].map(([name, state]) => (
        <div key={name} className="m-tint-cyan flex items-center justify-between rounded-xl px-3 py-2.5">
          <span className="text-sm font-medium text-foreground">{name}</span>
          <span className="text-xs text-[#0E7490] dark:text-[#67e8f9]">{state}</span>
        </div>
      ))}
    </div>
  );
}

export function AnalyticsPreview() {
  return (
    <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 shadow-card">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">Analytics</p>
        <span className="m-tint-amber rounded-full px-2 py-0.5 text-[11px] font-semibold text-[#C2410C] dark:text-[#fdba74]">
          Demo data
        </span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[
          ['Accepted', '640'],
          ['Replies', '27'],
          ['Bounces', '8'],
        ].map(([label, value]) => (
          <div key={label} className="m-tint-indigo rounded-xl px-2 py-3">
            <p className="text-[11px] text-muted-foreground">{label}</p>
            <p className="text-lg font-semibold text-foreground">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
