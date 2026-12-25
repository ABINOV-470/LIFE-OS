import React, { useState } from 'react';
import {
  NecessityType,
  PaymentMethod,
  Transaction,
  TransactionType,
} from '../types/models';
import { useLifeOS } from '../context/LifeOSContext';
import { CURRENCY_CONFIG, paiseToRupees, rupeesToPaise } from '../utils/currencyUtils';
import { todayISO } from '../utils/dateUtils';

interface ExpenseFormProps {
  initial?: Transaction | null;
  defaultType?: TransactionType;
  onClose: () => void;
}

export const ExpenseForm: React.FC<ExpenseFormProps> = ({
  initial,
  defaultType = 'expense',
  onClose,
}) => {
  const { state, addTransaction, updateTransaction, addExpenseCategory } = useLifeOS();
  const currency = state.user.currency;
  const currencySym = CURRENCY_CONFIG[currency]?.symbol ?? '₹';

  const [type, setType] = useState<TransactionType>(initial?.type ?? defaultType);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [amount, setAmount] = useState(
    initial ? String(paiseToRupees(initial.amountPaise)) : ''
  );
  const [date, setDate] = useState(initial?.date ?? todayISO(state.user.timezone));
  const [category, setCategory] = useState(
    initial?.category ??
      (defaultType === 'income' ? state.incomeCategories[0] : state.expenseCategories[0])
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    initial?.paymentMethod ?? 'UPI'
  );
  const [necessity, setNecessity] = useState<NecessityType>(initial?.necessity ?? 'Need');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [customCat, setCustomCat] = useState('');
  const [error, setError] = useState('');

  const categories = type === 'income' ? state.incomeCategories : state.expenseCategories;

  const handleAddCustomCategory = () => {
    const clean = customCat.trim();
    if (!clean) return;
    if (type === 'expense') {
      addExpenseCategory(clean);
      setCategory(clean);
    }
    setCustomCat('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const paise = rupeesToPaise(amount);
    if (!title.trim()) {
      setError(
        type === 'income'
          ? 'Please enter an income source.'
          : 'Please enter an expense description.'
      );
      return;
    }
    if (paise <= 0) {
      setError('Please enter a valid positive amount.');
      return;
    }

    const payload: Omit<Transaction, 'id'> = {
      type,
      title: title.trim(),
      amountPaise: paise,
      date: date || todayISO(state.user.timezone),
      category: category || 'Other',
      paymentMethod: type === 'expense' ? paymentMethod : undefined,
      necessity: type === 'expense' ? necessity : undefined,
      notes: notes.trim(),
    };

    if (initial) {
      updateTransaction(initial.id, payload);
    } else {
      addTransaction(payload);
    }
    onClose();
  };

  const inputCls =
    'w-full h-10 px-3 text-sm rounded-xl bg-white/70 dark:bg-white/6 border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#159D91]/40 dark:focus:ring-[#36D6C4]/40';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5';

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex gap-1 p-1 rounded-xl bg-slate-200/65 dark:bg-white/6">
        <button
          type="button"
          onClick={() => {
            setType('expense');
            setCategory(state.expenseCategories[0]);
          }}
          className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors ${
            type === 'expense'
              ? 'bg-white dark:bg-[#101827] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Expense
        </button>
        <button
          type="button"
          onClick={() => {
            setType('income');
            setCategory(state.incomeCategories[0]);
          }}
          className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors ${
            type === 'income'
              ? 'bg-white dark:bg-[#101827] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Income
        </button>
      </div>

      <div>
        <label className={labelCls}>
          {type === 'income' ? 'Income Source' : 'Expense Description'}
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={type === 'income' ? 'e.g., Freelance Project' : 'e.g., Weekly Groceries'}
          className={inputCls}
          autoFocus
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>
            Amount ({currency} {currencySym})
          </label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputCls}
          />
        </div>
      </div>

      <div>
        <label className={labelCls}>Category</label>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={inputCls}
        >
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        {type === 'expense' && (
          <div className="mt-2 flex gap-2">
            <input
              type="text"
              value={customCat}
              onChange={(e) => setCustomCat(e.target.value)}
              placeholder="Add custom category..."
              className="flex-1 h-9 px-3 text-xs rounded-xl bg-white/60 dark:bg-white/6 border border-slate-200 dark:border-white/12 text-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={handleAddCustomCategory}
              className="px-3 h-9 text-xs font-medium rounded-xl border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-slate-200/40 dark:hover:bg-white/10"
            >
              Add
            </button>
          </div>
        )}
      </div>

      {type === 'expense' && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Payment Method</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className={inputCls}
            >
              <option value="UPI">UPI</option>
              <option value="Card">Card</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Cash">Cash</option>
              <option value="Wallet">Wallet</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Need or Want</label>
            <select
              value={necessity}
              onChange={(e) => setNecessity(e.target.value as NecessityType)}
              className={inputCls}
            >
              <option value="Need">Need</option>
              <option value="Want">Want</option>
            </select>
          </div>
        </div>
      )}

      <div>
        <label className={labelCls}>Notes</label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional details..."
          className={inputCls}
        />
      </div>

      {error && <p className="text-xs font-medium text-red-500">{error}</p>}

      <div className="flex justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-white/14 text-slate-700 dark:text-slate-200"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-5 py-2 text-sm font-semibold rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18]"
        >
          {initial ? 'Save Changes' : `Record ${type === 'income' ? 'Income' : 'Expense'}`}
        </button>
      </div>
    </form>
  );
};
