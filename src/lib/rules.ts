// Shared rule matching, used when rules are applied to stored transactions.

export interface RuleLike {
  keyword: string;
  minAmount: number | null;
  maxAmount: number | null;
  category: string;
  entity: string;
}

export function matchRule<R extends RuleLike>(
  rules: R[],
  tx: { description: string; amount: number },
): R | undefined {
  const desc = tx.description.toLowerCase();
  const abs = Math.abs(tx.amount);
  return rules.find(r => {
    const keywordOk = !r.keyword || desc.includes(r.keyword.toLowerCase());
    const minOk = r.minAmount == null || abs >= r.minAmount;
    const maxOk = r.maxAmount == null || abs <= r.maxAmount;
    return keywordOk && minOk && maxOk;
  });
}

// What a matching rule changes. A rule never overwrites a category the user
// already set, and never moves a line that is already tagged away from "business".
export function ruleChanges(
  rule: RuleLike,
  tx: { category: string; entity: string },
): { category?: string; entity?: string } {
  const out: { category?: string; entity?: string } = {};
  if (rule.category && !tx.category) out.category = rule.category;
  if (rule.entity && (tx.entity === 'business' || !tx.entity) && rule.entity !== 'business') out.entity = rule.entity;
  return out;
}

// Reads rules pasted as lines of "keyword, category, entity".
// Category or entity may be empty, but not both.
export function parseRuleLines(text: string, entities: readonly string[]): {
  rules: Array<{ keyword: string; category: string; entity: string }>;
  errors: string[];
} {
  const rules: Array<{ keyword: string; category: string; entity: string }> = [];
  const errors: string[] = [];
  text.replace(/\r/g, '').split('\n').forEach((line, i) => {
    if (!line.trim()) return;
    const parts = line.split(line.includes('\t') ? '\t' : ',').map(p => p.trim());
    const [keyword, category = '', entityRaw = ''] = parts;
    const entity = entityRaw.toLowerCase();
    if (i === 0 && /^keyword$/i.test(keyword)) return; // header row
    if (!keyword) { errors.push(`Line ${i + 1}: no keyword`); return; }
    if (entity && !entities.includes(entity)) { errors.push(`Line ${i + 1}: unknown entity "${entityRaw}"`); return; }
    if (!category && !entity) { errors.push(`Line ${i + 1}: needs a category or an entity`); return; }
    rules.push({ keyword: keyword.toLowerCase(), category, entity });
  });
  return { rules, errors };
}
