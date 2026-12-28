import useSWR from 'swr';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchJson } from '@/lib/api-client';
import { RequestError } from '@/components/ui/request-error';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const compactRupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  maximumFractionDigits: 1,
});

export function FinanceTrend({
  period,
  className,
}: {
  period: 'week' | 'months';
  className?: string;
}) {
  const { data, error, isLoading, mutate } = useSWR<{
    points: { name: string; revenue: number; cost: number }[];
    hasRecords: boolean;
  }>(`/api/reports/trend?period=${period}`, fetchJson);

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>
          <h2>Recorded revenue and costs</h2>
        </CardTitle>
        <CardDescription>
          {period === 'week' ? 'Last 7 days' : 'Last 6 months'} · INR · UTC
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <RequestError message="Could not load financial activity." retry={() => void mutate()} />
        ) : isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Loading financial activity…
          </p>
        ) : !data?.hasRecords ? (
          <p className="text-sm text-muted-foreground">No financial records in this period.</p>
        ) : (
          <>
            <div
              className="h-64 min-w-0"
              role="img"
              aria-label="Line chart of recorded revenue and costs. Values are available below."
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.points}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="name"
                    fontSize={11}
                    tickLine={false}
                    minTickGap={22}
                    tick={{ fill: 'var(--muted-foreground)' }}
                  />
                  <YAxis
                    width={56}
                    fontSize={11}
                    tickLine={false}
                    tickFormatter={(value) => compactRupees.format(Number(value))}
                    tick={{ fill: 'var(--muted-foreground)' }}
                  />
                  <Tooltip
                    formatter={(value) => rupees.format(Number(value))}
                    contentStyle={{
                      backgroundColor: 'var(--popover)',
                      color: 'var(--popover-foreground)',
                      borderColor: 'var(--border)',
                      borderRadius: 8,
                    }}
                    labelStyle={{ color: 'var(--popover-foreground)' }}
                  />
                  <Legend />
                  <Line
                    dataKey="revenue"
                    name="Revenue"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                  <Line
                    dataKey="cost"
                    name="Costs"
                    stroke="var(--muted-foreground)"
                    strokeDasharray="4 3"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <details className="mt-4 text-sm">
              <summary className="cursor-pointer rounded-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                View chart values
              </summary>
              <table className="mt-2 w-full text-left">
                <thead>
                  <tr>
                    <th scope="col">Period</th>
                    <th scope="col">Revenue</th>
                    <th scope="col">Costs</th>
                  </tr>
                </thead>
                <tbody>
                  {data.points.map((point) => (
                    <tr key={point.name}>
                      <th scope="row" className="py-1 font-normal">
                        {point.name}
                      </th>
                      <td>{rupees.format(point.revenue)}</td>
                      <td>{rupees.format(point.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </>
        )}
      </CardContent>
    </Card>
  );
}
