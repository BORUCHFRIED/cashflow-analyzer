// Statement importer.
//
// Reads a pasted table or a CSV exported from a bank, card, Wise or Stripe and
// turns it into { date, description, amount } rows. It finds the header row and
// the date / description / amount columns by name (English and Hebrew), so the
// same upload box works for every source. Files with no header fall back to
// the original "date, description, amount" format.

export interface ImportedRow {
  date: string; // ISO
  description: string;
  amount: number; // + money in, - money out
}

export interface ImportResult {
  rows: ImportedRow[];
  skipped: number; // lines that looked like data but could not be read
  mapping: string; // human-readable note on which columns were used
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

function utcNoon(y: number, m: number, d: number): Date | null {
  if (!y || !m || !d || m < 1 || m > 12 || d < 1 || d > 31) return null;
  if (y < 100) y += 2000;
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return isNaN(date.getTime()) ? null : date;
}

// Day comes first unless the year does (banks here are UK and Israeli).
// Stripe / US style "Nov 25, 2026" and bank style "24 Nov 2026" are also read.
export function parseAnyDate(raw: string): Date | null {
  const s = raw.trim().replace(/^"|"$/g, '');
  if (!s) return null;

  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return utcNoon(+m[1], +m[2], +m[3]);

  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) return utcNoon(+m[3], +m[2], +m[1]);

  m = s.match(/^(\d{1,2})[\s-]+([A-Za-z]{3,9})\.?[\s-]+(\d{2,4})/);
  if (m) {
    const mon = MONTHS[m[2].slice(0, 4).toLowerCase()] ?? MONTHS[m[2].slice(0, 3).toLowerCase()];
    return mon ? utcNoon(+m[3], mon, +m[1]) : null;
  }

  m = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/);
  if (m) {
    const mon = MONTHS[m[1].slice(0, 4).toLowerCase()] ?? MONTHS[m[1].slice(0, 3).toLowerCase()];
    return mon ? utcNoon(+m[3], mon, +m[2]) : null;
  }
  return null;
}

// "1,234.50", "₪1,234.50", "(1,234.50)", "1,234.50-", "-£12.00", "$78.00 USD"
export function parseAmount(raw: string): number | null {
  let s = (raw ?? '').trim().replace(/^"|"$/g, '');
  if (!s || s === '-' || s === '—') return null;
  s = s.replace(/[‎‏‪-‮]/g, '');
  let negative = false;
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1); }
  if (/-\s*$/.test(s)) { negative = true; s = s.replace(/-\s*$/, ''); }
  if (/^\s*[-−]/.test(s) || /^[^\d]*[-−]/.test(s)) negative = true;
  s = s.replace(/[A-Za-z£$₪€\s,+\-−]/g, '');
  if (!s || !/^\d*\.?\d+$/.test(s)) return null;
  const n = parseFloat(s);
  if (isNaN(n)) return null;
  return negative ? -n : n;
}

function splitLine(line: string, delim: string): string[] {
  if (delim !== ',') return line.split(delim).map(c => c.trim().replace(/^"|"$/g, ''));
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') { cur += '"'; i++; } else quoted = !quoted;
    } else if (ch === ',' && !quoted) {
      out.push(cur.trim()); cur = '';
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function detectDelimiter(lines: string[]): string {
  const sample = lines.slice(0, 15);
  const count = (d: string) => sample.reduce((s, l) => s + (l.split(d).length - 1), 0);
  const tab = count('\t'), semi = count(';'), pipe = count('|'), comma = count(',');
  if (tab >= sample.length) return '\t';
  if (pipe >= sample.length * 2 && pipe > comma) return '|';
  if (semi >= sample.length * 2 && semi > comma) return ';';
  return ',';
}

type Role = 'date' | 'description' | 'amount' | 'in' | 'out';

// Header words for each role. Checked in order, so the more specific
// in / out columns win over a generic "amount".
const HEADER_WORDS: Array<[Role, RegExp]> = [
  ['in', /(paid in|money in|credit|^in\b|\bin \(|זכות|הפקדה)/i],
  ['out', /(paid out|money out|debit|^out\b|\bout \(|חובה|משיכה)/i],
  ['date', /(^date|transaction date|created|תאריך)/i],
  ['description', /(description|details|narrative|reference|merchant|payee|name|memo|תיאור|פרטים|פירוט|סוג תנועה|שם בית העסק|בית עסק)/i],
  ['amount', /(amount|sum|total|value|net|סכום)/i],
];

function roleOf(header: string): Role | null {
  const h = header.trim();
  if (!h) return null;
  if (/balance|יתרה|עמלה/i.test(h) && !/זכות|חובה/i.test(h)) return null;
  if (/fee/i.test(h) && !/after fees/i.test(h)) return null;
  // One signed column named for both directions, e.g. "זכות/חובה" or "Credit/Debit".
  if (/זכות/.test(h) && /חובה/.test(h)) return 'amount';
  if (/credit/i.test(h) && /debit/i.test(h)) return 'amount';
  for (const [role, re] of HEADER_WORDS) if (re.test(h)) return role;
  return null;
}

export function importStatement(raw: string): ImportResult {
  const lines = raw.replace(/\r/g, '').split('\n').filter(l => l.trim());
  if (!lines.length) return { rows: [], skipped: 0, mapping: '' };

  const delim = detectDelimiter(lines);
  const table = lines.map(l => splitLine(l, delim));

  // Find the header row: the first of the top 20 lines naming a date column
  // and at least one money column.
  let headerIdx = -1;
  let cols: Partial<Record<Role, number>> = {};
  for (let i = 0; i < Math.min(table.length, 20); i++) {
    const found: Partial<Record<Role, number>> = {};
    table[i].forEach((cell, c) => {
      const role = roleOf(cell);
      if (role && found[role] === undefined) found[role] = c;
    });
    const hasMoney = found.amount !== undefined || found.in !== undefined || found.out !== undefined;
    if (found.date !== undefined && hasMoney) { headerIdx = i; cols = found; break; }
  }

  const rows: ImportedRow[] = [];
  let skipped = 0;

  if (headerIdx === -1) {
    // No header: original format "date, description..., amount".
    for (const parts of table) {
      if (parts.length < 3) { skipped++; continue; }
      const date = parseAnyDate(parts[0]);
      const amount = parseAmount(parts[parts.length - 1]);
      if (!date || amount === null) { skipped++; continue; }
      rows.push({ date: date.toISOString(), description: parts.slice(1, -1).join(', '), amount });
    }
    return { rows, skipped, mapping: 'No header row found: read as date, description, amount' };
  }

  const header = table[headerIdx];
  for (const parts of table.slice(headerIdx + 1)) {
    const date = parseAnyDate(parts[cols.date!] ?? '');
    if (!date) { skipped++; continue; }

    let amount: number | null = null;
    if (cols.in !== undefined || cols.out !== undefined) {
      const moneyIn = cols.in !== undefined ? parseAmount(parts[cols.in] ?? '') : null;
      const moneyOut = cols.out !== undefined ? parseAmount(parts[cols.out] ?? '') : null;
      if (moneyIn) amount = Math.abs(moneyIn);
      else if (moneyOut) amount = -Math.abs(moneyOut);
    }
    if (amount === null && cols.amount !== undefined) amount = parseAmount(parts[cols.amount] ?? '');
    if (amount === null || amount === 0) { skipped++; continue; }

    const description = cols.description !== undefined
      ? (parts[cols.description] ?? '').trim()
      : parts.filter((_, c) => c !== cols.date && c !== cols.amount && c !== cols.in && c !== cols.out).join(' ').trim();

    rows.push({ date: date.toISOString(), description: description || '(no description)', amount });
  }

  const used = (Object.keys(cols) as Role[])
    .map(r => `${r} = "${header[cols[r]!]}"`)
    .join(', ');
  return { rows, skipped, mapping: `Columns used: ${used}` };
}
