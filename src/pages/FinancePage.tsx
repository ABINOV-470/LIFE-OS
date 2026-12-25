import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Plus,
  AlertTriangle,
  Pencil,
  Trash2,
} from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';
import { GlassCard } from '../components/GlassCard';
import { KPIWidget } from '../components/KPIWidget';
import { ChartCard } from '../components/ChartCard';
import { Modal, ConfirmDialog } from '../components/Modal';
import { ExpenseForm } from '../components/ExpenseForm';
import { SearchBar, EmptyState } from '../components/EmptyState';
import { CurrencyCode, Transaction, TransactionType } from '../types/models';
import { formatCurrency, formatMoneyPaise } from '../utils/formatters';
import { formatShortDate, getCurrentMonthPrefix, getLastNDaysISO } from '../utils/dateUtils';
import { getDashboardMetrics, getExpenseBreakdown } from '../utils/calculations';
import { paiseToRupees, rupeesToPaise, sumPaise } from '../utils/currencyUtils';

const PIE_DARK = ['#36D6C4', '#75A7FF', '#9B7BFF', '#34D399', '#FBBF24', '#F87171', '#A3E635'];
const PIE_LIGHT = ['#159D91', '#527FD1', '#7C5CFA', '#16A34A', '#D97706', '#DC2626', '#65A30D'];

export const FinancePage: React.FC = () => {
  const { state, updateUser, updateBudget, deleteTransaction } = useLifeOS();
  const isDark = state.user.theme === 'dark';
  const currency = state.user.currency;
  const privacy = state.user.privacyMode;
  const tz = state.user.timezone || undefined;
  const monthPrefix = getCurrentMonthPrefix(new Date(), tz);

  const [tab, setTab] = useState<'overview' | 'transactions' | 'budgets'>('overview');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Transaction | null>(null);

  // Budget form state (displayed & edited in major units like ₹ Rupees, persisted in exact integer paise)
  const [monthlyLimitInput, setMonthlyLimitInput] = useState(() =>
    String(paiseToRupees(state.budget.monthlyLimitPaise))
  );
  const [categoryLimitsInput, setCategoryLimitsInput] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    state.expenseCategories.forEach((c) => {
      out[c] = String(paiseToRupees(state.budget.categoryLimitsPaise[c] ?? 500000));
    });
    return out;
  });

  // Synchronize budget form inputs whenever cloud/account state loads or expense categories update
  useEffect(() => {
    setMonthlyLimitInput(String(paiseToRupees(state.budget.monthlyLimitPaise)));
    const out: Record<string, string> = {};
    state.expenseCategories.forEach((c) => {
      out[c] = String(paiseToRupees(state.budget.categoryLimitsPaise[c] ?? 500000));
    });
    setCategoryLimitsInput(out);
  }, [state.budget, state.expenseCategories]);

  const metrics = useMemo(() => getDashboardMetrics(state), [state]);
  const expenseBreakdown = useMemo(
    () => getExpenseBreakdown(state, monthPrefix),
    [state, monthPrefix]
  );

  const spendingAlerts = useMemo(() => {
    const alerts: string[] = [];
    if (state.budget.monthlyLimitPaise > 0) {
      if (metrics.budgetUtilizationPct >= 100) {
        alerts.push(
          `Overall monthly budget exceeded (${metrics.budgetUtilizationPct}% of ${formatMoneyPaise(
            state.budget.monthlyLimitPaise,
            currency,
            privacy
          )}).`
        );
      } else if (metrics.budgetUtilizationPct >= 80) {
        alerts.push(`Monthly budget utilization has reached ${metrics.budgetUtilizationPct}%.`);
      }
    }

    expenseBreakdown.forEach((cat) => {
      const limitPaise = state.budget.categoryLimitsPaise[cat.name];
      if (limitPaise && limitPaise > 0) {
        const pct = Math.round((cat.valuePaise / limitPaise) * 100);
        if (pct >= 100) {
          alerts.push(`${cat.name} spending is at ${pct}% of its category limit.`);
        } else if (pct >= 85) {
          alerts.push(`${cat.name} is approaching its category limit (${pct}%).`);
        }
      }
    });
    return alerts;
  }, [metrics, expenseBreakdown, state.budget, currency, privacy]);

  const dailySpendingData = useMemo(() => {
    const days = getLastNDaysISO(14, new Date(), tz);
    return days.map((iso) => {
      const spentPaise = sumPaise(
        state.transactions
          .filter((t) => t.type === 'expense' && t.date === iso)
          .map((t) => t.amountPaise)
      );
      return { date: iso.slice(5), spent: paiseToRupees(spentPaise) };
    });
  }, [state.transactions, tz]);

  const monthlyComparisonData = useMemo(() => {
    const map: Record<string, { month: string; incomePaise: number; expensesPaise: number }> = {};
    state.transactions.forEach((tx) => {
      const ym = tx.date.slice(0, 7);
      if (!ym) return;
      if (!map[ym]) {
        const d = new Date(`${ym}-01T00:00:00`);
        map[ym] = {
          month: Number.isNaN(d.getTime())
            ? ym
            : d.toLocaleDateString('en-US', { month: 'short' }),
          incomePaise: 0,
          expensesPaise: 0,
        };
      }
      if (tx.type === 'income') {
        map[ym].incomePaise = sumPaise([map[ym].incomePaise, tx.amountPaise]);
      } else {
        map[ym].expensesPaise = sumPaise([map[ym].expensesPaise, tx.amountPaise]);
      }
    });
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => ({
        month: v.month,
        income: paiseToRupees(v.incomePaise),
        expenses: paiseToRupees(v.expensesPaise),
      }));
  }, [state.transactions]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...state.transactions]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (
          q &&
          !tx.title.toLowerCase().includes(q) &&
          !tx.category.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [state.transactions, search, typeFilter]);

  const handleSaveBudgets = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedMonthlyPaise = rupeesToPaise(monthlyLimitInput);
    const monthlyLimitPaise = Math.max(100, parsedMonthlyPaise || state.budget.monthlyLimitPaise);
    const categoryLimitsPaise: Record<string, number> = {};
    state.expenseCategories.forEach((c) => {
      categoryLimitsPaise[c] = Math.max(0, rupeesToPaise(categoryLimitsInput[c] ?? '0'));
    });
    updateBudget({ monthlyLimitPaise, categoryLimitsPaise });
  };

  const primaryAccent = isDark ? '#36D6C4' : '#159D91';
  const positiveAccent = isDark ? '#34D399' : '#16A34A';
  const warningAccent = isDark ? '#FBBF24' : '#D97706';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const pieColors = isDark ? PIE_DARK : PIE_LIGHT;
  const tooltipStyle = {
    backgroundColor: isDark ? 'rgba(16, 24, 39, 0.94)' : 'rgba(255, 255, 255, 0.95)',
    border: isDark ? '1px solid rgba(255,255,255,0.14)' : '1px solid rgba(15,23,42,0.08)',
    borderRadius: '12px',
    color: isDark ? '#F8FAFC' : '#0F172A',
    fontSize: '12px',
  };
  const barCursorStyle = {
    fill: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.05)',
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <GlassCard padding="lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Personal Cashflow & Budgets · Integer Paise Ledger
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Finance Manager
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={currency}
              onChange={(e) => updateUser({ currency: e.target.value as CurrencyCode })}
              aria-label="Preferred currency"
              className="h-10 px-3 text-xs font-medium rounded-xl bg-white dark:bg-[#101827] border border-slate-200 dark:border-white/14 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#159D91]/40 dark:focus:ring-[#36D6C4]/40"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="JPY">JPY (¥)</option>
              <option value="AUD">AUD (A$)</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setTxDefaultType('income');
                setTxModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-200/50 dark:hover:bg-white/8 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-[#16A34A] dark:text-[#34D399]" />
              Add Income
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setTxDefaultType('expense');
                setTxModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] text-xs font-semibold hover:opacity-90 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Record Expense
            </button>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-200/60 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-slate-200/65 dark:bg-white/7">
            {[
              { id: 'overview', label: 'Overview & Analytics' },
              { id: 'transactions', label: `Transactions (${state.transactions.length})` },
              { id: 'budgets', label: 'Budget Limits' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-white dark:bg-[#101827] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
            Budget usage: {metrics.budgetUtilizationPct}%
          </span>
        </div>
      </GlassCard>

      {/* Spending Alerts */}
      {spendingAlerts.length > 0 && (
        <GlassCard padding="sm" className="border-amber-500/35">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                Spending Alerts
              </p>
              {spendingAlerts.map((alert) => (
                <p key={alert} className="text-xs text-slate-700 dark:text-slate-200">
                  {alert}
                </p>
              ))}
            </div>
          </div>
        </GlassCard>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPIWidget
          label="Monthly Income"
          value={formatMoneyPaise(metrics.monthlyIncomePaise, currency, privacy)}
          detail="Current calendar month"
          icon={<TrendingUp className="w-4 h-4" />}
          tone="positive"
        />
        <KPIWidget
          label="Monthly Expenses"
          value={formatMoneyPaise(metrics.monthlyExpensesPaise, currency, privacy)}
          detail={`${metrics.budgetUtilizationPct}% of budget used`}
          icon={<TrendingDown className="w-4 h-4" />}
          tone={metrics.budgetUtilizationPct >= 85 ? 'warning' : 'secondary'}
        />
        <KPIWidget
          label="Net Monthly Savings"
          value={formatMoneyPaise(metrics.monthlySavingsPaise, currency, privacy)}
          detail={
            metrics.monthlyIncomePaise > 0
              ? `${metrics.savingsRatePct}% savings rate`
              : 'No income logged'
          }
          icon={<PiggyBank className="w-4 h-4" />}
          tone={metrics.monthlySavingsPaise >= 0 ? 'positive' : 'danger'}
        />
        <KPIWidget
          label="Remaining Budget"
          value={formatMoneyPaise(metrics.remainingBudgetPaise, currency, privacy)}
          detail={`Monthly cap: ${formatMoneyPaise(state.budget.monthlyLimitPaise, currency, privacy)}`}
          icon={<Wallet className="w-4 h-4" />}
          tone={metrics.remainingBudgetPaise < 0 ? 'danger' : 'primary'}
        />
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <ChartCard title="Income vs Expenses" subtitle="Monthly cashflow comparison">
            {monthlyComparisonData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                Add income or expenses to view monthly comparison.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyComparisonData} margin={{ top: 8, right: 12, left: -6, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="month" stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip
                    cursor={barCursorStyle}
                    contentStyle={tooltipStyle}
                    formatter={(v) => formatCurrency(Number(v ?? 0), currency, privacy)}
                  />
                  <Bar dataKey="income" name="Income" fill={positiveAccent} radius={[6, 6, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="expenses" name="Expenses" fill={warningAccent} radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <ChartCard title="Expense Breakdown" subtitle="By category this month">
            {expenseBreakdown.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                No expenses recorded this month.
              </div>
            ) : (
              <div className="h-full flex flex-col sm:flex-row items-center gap-4">
                <div className="w-full sm:w-1/2 h-48 sm:h-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={expenseBreakdown}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={72}
                        paddingAngle={3}
                      >
                        {expenseBreakdown.map((entry, idx) => (
                          <Cell key={entry.name} fill={pieColors[idx % pieColors.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(v) => formatCurrency(Number(v ?? 0), currency, privacy)}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="w-full sm:w-1/2 space-y-2 max-h-52 overflow-y-auto pr-1">
                  {expenseBreakdown.map((item, idx) => (
                    <div key={item.name} className="flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: pieColors[idx % pieColors.length] }}
                        />
                        <span className="text-slate-700 dark:text-slate-200 truncate">{item.name}</span>
                      </div>
                      <span className="font-mono-tabular text-slate-900 dark:text-white shrink-0">
                        {formatMoneyPaise(item.valuePaise, currency, privacy)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </ChartCard>

          <ChartCard title="Daily Spending Trend" subtitle="Last 14 days of expense activity">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailySpendingData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="spendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={primaryAccent} stopOpacity={0.35} />
                    <stop offset="95%" stopColor={primaryAccent} stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="date" stroke={tickColor} fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) => formatCurrency(Number(v ?? 0), currency, privacy)}
                />
                <Area
                  type="monotone"
                  dataKey="spent"
                  name="Spent"
                  stroke={primaryAccent}
                  strokeWidth={2}
                  fill="url(#spendGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>

          <GlassCard padding="md">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Category Budget Utilisation
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Current month spending against category targets
            </p>
            <div className="mt-4 space-y-3.5 max-h-60 overflow-y-auto pr-1">
              {state.expenseCategories.map((cat) => {
                const spentPaise = expenseBreakdown.find((e) => e.name === cat)?.valuePaise ?? 0;
                const limitPaise = state.budget.categoryLimitsPaise[cat] ?? 0;
                const pct =
                  limitPaise > 0 ? Math.min(100, Math.round((spentPaise / limitPaise) * 100)) : 0;
                const over = limitPaise > 0 && spentPaise > limitPaise;
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-100">{cat}</span>
                      <span className="font-mono-tabular text-slate-600 dark:text-slate-300">
                        {formatMoneyPaise(spentPaise, currency, privacy)} /{' '}
                        {formatMoneyPaise(limitPaise, currency, privacy)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          over
                            ? 'bg-red-500'
                            : pct >= 85
                              ? 'bg-amber-500'
                              : 'bg-[#159D91] dark:bg-[#36D6C4]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </GlassCard>
        </div>
      )}

      {tab === 'transactions' && (
        <GlassCard padding="md">
          <div className="flex flex-col sm:flex-row gap-3 pb-4 border-b border-slate-200/60 dark:border-white/10">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search transactions..."
              className="flex-1"
            />
            <div className="inline-flex p-1 rounded-xl bg-slate-200/60 dark:bg-white/6">
              {(['all', 'expense', 'income'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg capitalize transition-colors ${
                    typeFilter === t
                      ? 'bg-white dark:bg-[#101827] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {filteredTransactions.length === 0 ? (
            <EmptyState
              icon={<Wallet className="w-5 h-5" />}
              title="No transactions found"
              description="Record an income or expense entry to track your cashflow."
              actionLabel="Record Expense"
              onAction={() => {
                setEditingTx(null);
                setTxDefaultType('expense');
                setTxModalOpen(true);
              }}
            />
          ) : (
            <div className="divide-y divide-slate-200/50 dark:divide-white/8">
              {filteredTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {tx.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {tx.category} · <span className="font-mono-tabular">{formatShortDate(tx.date)}</span>
                      {tx.paymentMethod ? ` · ${tx.paymentMethod}` : ''}
                      {tx.necessity ? ` · ${tx.necessity}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-sm font-semibold font-mono-tabular ${
                        tx.type === 'income'
                          ? 'text-[#16A34A] dark:text-[#34D399]'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatMoneyPaise(tx.amountPaise, currency, privacy)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTx(tx);
                        setTxDefaultType(tx.type);
                        setTxModalOpen(true);
                      }}
                      aria-label="Edit transaction"
                      className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(tx)}
                      aria-label="Delete transaction"
                      className="p-2 rounded-lg text-slate-500 hover:text-red-500 dark:text-slate-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      )}

      {tab === 'budgets' && (
        <GlassCard padding="lg">
          <form onSubmit={handleSaveBudgets} className="space-y-6">
            <div className="max-w-sm">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Overall Monthly Budget Limit ({currency})
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                value={monthlyLimitInput}
                onChange={(e) => setMonthlyLimitInput(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono-tabular rounded-xl bg-white/70 dark:bg-white/6 border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white"
              />
            </div>

            <div className="pt-4 border-t border-slate-200/60 dark:border-white/10">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
                Category-Wise Monthly Limits ({currency})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {state.expenseCategories.map((cat) => (
                  <div key={cat}>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      {cat}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={categoryLimitsInput[cat] ?? '0'}
                      onChange={(e) =>
                        setCategoryLimitsInput((prev) => ({ ...prev, [cat]: e.target.value }))
                      }
                      className="w-full h-10 px-3 text-sm font-mono-tabular rounded-xl bg-white/70 dark:bg-white/6 border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 text-xs font-semibold rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] hover:opacity-90"
              >
                Save Budget Configuration
              </button>
            </div>
          </form>
        </GlassCard>
      )}

      <Modal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        title={editingTx ? 'Edit Transaction' : 'Record Transaction'}
      >
        <ExpenseForm
          initial={editingTx}
          defaultType={txDefaultType}
          onClose={() => setTxModalOpen(false)}
        />
      </Modal>

      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && deleteTransaction(confirmDelete.id)}
        title="Delete Transaction"
        message={`Delete "${confirmDelete?.title}" from your financial ledger?`}
      />
    </div>
  );
};
