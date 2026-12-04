import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts';
import { formatMoneyCents, type DashboardSummary } from '@financas/shared';

export function DashboardCharts({ summary, privacy, showValues }: {
  summary: DashboardSummary;
  privacy: boolean;
  showValues: (cents: number) => string;
}) {
  return <div className="grid two dashboard-charts">
    <section className="card chart-card">
      <div className="card-heading"><div><h2>Gastos por categoria</h2><p>Para onde foi seu dinheiro neste mês.</p></div></div>
      {summary.byCategory.length ? <div className="donut-content">
        <div className="chart-frame donut-frame"><ResponsiveContainer width="100%" height="100%"><PieChart>
          <Pie data={summary.byCategory} dataKey="amountCents" nameKey="name" innerRadius="62%" outerRadius="90%" paddingAngle={2} stroke="none">
            {summary.byCategory.map((entry) => <Cell key={entry.categoryId} fill={entry.color} />)}
          </Pie>
          <Tooltip formatter={(value) => privacy ? '•••••' : formatMoneyCents(Number(value))} />
        </PieChart></ResponsiveContainer></div>
        <div className="category-legend">{summary.byCategory.slice(0, 6).map((category) => <div className="legend-row" key={category.categoryId}>
          <span><i style={{ background: category.color }} />{category.name}</span><strong>{showValues(category.amountCents)}</strong>
        </div>)}</div>
      </div> : <EmptyChart message="Ainda não há despesas neste mês." />}
    </section>
    <section className="card chart-card">
      <div className="card-heading"><div><h2>Receitas e despesas</h2><p>Últimos seis meses.</p></div></div>
      <div className="chart-frame bar-frame">{summary.months.some((entry) => entry.incomeCents || entry.expenseCents) ? <ResponsiveContainer width="100%" height="100%"><BarChart data={summary.months} margin={{ top: 10, right: 2, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)" />
        <XAxis dataKey="month" tickFormatter={shortMonth} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 10 }} />
        <YAxis hide />
        <Tooltip labelFormatter={(label) => formattedMonth(String(label))} formatter={(value) => privacy ? '•••••' : formatMoneyCents(Number(value))} />
        <Bar dataKey="incomeCents" name="Receitas" fill="#66a783" radius={[4, 4, 0, 0]} maxBarSize={22} />
        <Bar dataKey="expenseCents" name="Despesas" fill="#d77d69" radius={[4, 4, 0, 0]} maxBarSize={22} />
      </BarChart></ResponsiveContainer> : <EmptyChart message="Seus próximos meses aparecerão aqui." />}</div>
      <div className="chart-legend"><span><i className="legend-income" />Receitas</span><span><i className="legend-expense" />Despesas</span></div>
    </section>
  </div>;
}

function EmptyChart({ message }: { message: string }) { return <div className="empty-chart">{message}</div>; }
function formattedMonth(month: string): string { return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date(`${month}-01T12:00:00`)); }
function shortMonth(month: string): string { return new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(new Date(`${month}-01T12:00:00`)).replace('.', ''); }
