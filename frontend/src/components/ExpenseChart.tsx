import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import type { Transaction } from "../services/api";

const MONTHS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Aoû", "Sep", "Oct", "Nov", "Déc"];

export default function ExpenseChart({
  transactions,
}: {
  transactions: Transaction[];
}) {
  const totals = new Map<string, number>();

  transactions
    .filter((transaction) => transaction.type === "expense")
    .forEach((transaction) => {
      const [year, month] = transaction.date.split("-").map(Number);
      if (!year || !month) return;
      const key = `${year}-${month - 1}`;
      totals.set(key, (totals.get(key) ?? 0) + transaction.amount);
    });

  const data = [...totals.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, expenses]) => {
      const month = Number(key.split("-")[1]);
      return { month: MONTHS[month] ?? key, expenses };
    });
  return (
    <div className="chart-card">
      <h3>Évolution des dépenses</h3>

      {data.length === 0 ? (
        <p>Ajoute une dépense pour voir l'évolution.</p>
      ) : (
      <ResponsiveContainer width="100%" height={280}>
        <AreaChart data={data}>
          <defs>
            <linearGradient id="expenseColor" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#16a34a" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#16a34a" stopOpacity={0} />
            </linearGradient>
          </defs>

          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="month" />
          <YAxis />
          <Tooltip />
          <Area
            type="monotone"
            dataKey="expenses"
            stroke="#16a34a"
            fill="url(#expenseColor)"
          />
        </AreaChart>
      </ResponsiveContainer>
      )}
    </div>
  );
}