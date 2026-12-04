import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

const ProjectAnalytics = ({ analytics }) => {
  if (!analytics?.summary) return null;

  const { summary, eventsByDay = [], eventsByEnvironment = [] } = analytics;

  const stats = [
    { label: 'Total Issues', value: summary.totalIssues, tone: 'text-white' },
    { label: 'Open Issues', value: summary.openIssues, tone: 'text-red-400' },
    { label: 'Resolved', value: summary.resolvedIssues, tone: 'text-emerald-400' },
    { label: 'Total Events', value: summary.totalEvents, tone: 'text-purple-300' },
  ];

  return (
    <div className="space-y-4">
      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-white/8 bg-zinc-900/40 p-4 backdrop-blur-xl"
          >
            <span className="text-[11px] font-medium text-zinc-400">{stat.label}</span>
            <p className={`mt-1 text-2xl font-bold tracking-tight ${stat.tone}`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* 7-Day Trend Chart & Environment Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl border border-white/8 bg-zinc-900/40 p-5 backdrop-blur-xl">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-4">
            Error Events (Last 7 Days)
          </h3>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={eventsByDay} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="wdibEventsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#a855f7" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="date" stroke="#71717a" fontSize={11} tickLine={false} />
                <YAxis stroke="#71717a" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#18181b',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                    color: '#f4f4f5',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  name="Events"
                  stroke="#a855f7"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#wdibEventsGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-white/8 bg-zinc-900/40 p-5 backdrop-blur-xl">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-4">
            By Environment
          </h3>
          {eventsByEnvironment.length === 0 ? (
            <p className="text-xs text-zinc-500">No events recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {eventsByEnvironment.map((item) => {
                const max = Math.max(...eventsByEnvironment.map((e) => e.count), 1);
                const pct = Math.round((item.count / max) * 100);
                return (
                  <div key={item.environment} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-zinc-300">{item.environment}</span>
                      <span className="font-semibold text-zinc-400">{item.count}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-purple-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProjectAnalytics;