export type Currency = 'GBP' | 'ILS' | 'USD';

export const CURRENCIES: Currency[] = ['GBP', 'ILS', 'USD'];

export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  GBP: '£',
  ILS: '₪',
  USD: '$',
};

// Who a transaction belongs to. Only "business" counts in income, expenses and profit.
export const ENTITIES = ['business', 'amf', 'personal', 'transfer'] as const;
export type Entity = (typeof ENTITIES)[number];

export const ENTITY_LABELS: Record<string, string> = {
  business: "Minki's",
  amf: 'AMF Estates',
  personal: 'Personal',
  transfer: 'Transfer',
};

export const ENTITY_BADGE: Record<string, string> = {
  business: 'bg-emerald-50 text-emerald-700',
  amf: 'bg-sky-50 text-sky-700',
  personal: 'bg-purple-50 text-purple-700',
  transfer: 'bg-gray-100 text-gray-600',
};

// Real-world sources, grouped by the currency account they are uploaded into.
export const SOURCES: Record<Currency, string[]> = {
  GBP: ['TSB', 'TSB Card', 'Stripe', 'Wise'],
  ILS: ['Mizrahi', 'Isracard', 'Mercantile', 'Mercantile Visa', 'Cash', 'Wise'],
  USD: ['Zelle', 'Stripe', 'Cash'],
};

export const CATEGORIES = [
  'Staff & Salaries',
  'Rent & Office',
  'Marketing & Ads',
  'Suppliers & Materials',
  'Infrastructure & Software',
  'Sales Revenue',
  'Service Revenue',
  'Loans & Finance',
  'Taxes & Compliance',
  'General Expenses',
  'Other',
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<string, string> = {
  'Staff & Salaries': 'Staff & Salaries',
  'Rent & Office': 'Rent & Office',
  'Marketing & Ads': 'Marketing & Ads',
  'Suppliers & Materials': 'Suppliers & Materials',
  'Infrastructure & Software': 'Infrastructure & Software',
  'Sales Revenue': 'Sales Revenue',
  'Service Revenue': 'Service Revenue',
  'Loans & Finance': 'Loans & Finance',
  'Taxes & Compliance': 'Taxes & Compliance',
  'General Expenses': 'General Expenses',
  'Other': 'Other',
  '': 'No Category',
};

export interface Transaction {
  id: string;
  accountId: string;
  date: string;
  description: string;
  amount: number;
  category: string;
  notes: string;
  month: string;
  source: string;
  entity: string;
  plMonth: string;
}

export interface CategoryRule {
  id: string;
  keyword: string;
  minAmount: number | null;
  maxAmount: number | null;
  category: string;
  entity: string;
}

export interface Account {
  id: string;
  currency: string;
  transactions: Transaction[];
}

export interface ExchangeRate {
  id: string;
  fromCurrency: string;
  toCurrency: string;
  rate: number;
}

export interface Metrics {
  totalIncome: number;
  totalExpenses: number;
  netCashflow: number;
  profitMargin: number;
}

export type AnalysisMode = 'full' | 'savings' | 'risk';
