import { CmsCardItem } from '@/types/cms';
import { getIndicatorAnnualRow } from '@/data/pillarAgregatData';

interface AnnualEntry {
  target?: string;
  capaian?: string;
}

function parseNumericMetric(val: string | undefined | null): number | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed === '—' || trimmed === '-') return null;
  const withoutParens = trimmed.replace(/\(.*?\)/g, '').trim();
  if (/[a-zA-Z]{3,}/.test(withoutParens.replace(/^(unit|satdik|orang|jiwa|persen|poin)/i, '').trim())) {
    return null;
  }
  const clean = withoutParens.replace(/[^0-9,.-]/g, '').trim();
  if (!clean) return null;

  let normalized = clean;
  if (normalized.includes('.') && normalized.includes(',')) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (normalized.includes('.')) {
    const parts = normalized.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      normalized = normalized.replace(/\./g, '');
    }
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(',', '.');
  }

  const num = parseFloat(normalized);
  return Number.isNaN(num) ? null : num;
}

function isEmptyMetric(val: string | undefined | null): boolean {
  if (!val) return true;
  const t = val.trim();
  return t === '' || t === '—' || t === '-';
}

export interface ResolvedCardMetrics {
  value: string;
  target: string;
  percent: number | undefined;
  status: string;
}

/**
 * Resolves a card's displayed value, target, percent, and status for a given year (2025-2029).
 * For the current baseline year (2026), preserves the card's front metrics when set.
 * For other years, reads from `card.annualTargets[year]` (or fallback annual row if unset).
 */
export function resolveCardForYear(card: CmsCardItem, year: number): ResolvedCardMetrics {
  const defaultPercent =
    card.percent !== null && card.percent !== undefined ? card.percent : undefined;

  if (year === 2026) {
    return {
      value: card.value,
      target: card.target,
      percent: defaultPercent,
      status: card.status,
    };
  }

  const rawAnnual =
    card.annualTargets && typeof card.annualTargets === 'object'
      ? (card.annualTargets as Record<string, AnnualEntry>)
      : null;

  const yearKey = String(year);
  let entry: AnnualEntry | undefined = rawAnnual?.[yearKey];

  if (!entry) {
    const fallbackRow = getIndicatorAnnualRow(card.slug || card.id, card.title);
    const fb = fallbackRow?.years?.[year as 2025 | 2026 | 2027 | 2028 | 2029];
    if (fb) {
      entry = {
        target: fb.target,
        capaian: fb.capaian,
      };
    }
  }

  const rawTarget = entry?.target;
  const rawCapaian = entry?.capaian;

  const value = !isEmptyMetric(rawCapaian) ? rawCapaian!.trim() : '—';
  const target = !isEmptyMetric(rawTarget)
    ? `Target ${year}: ${rawTarget!.trim()}${card.unit && !rawTarget!.toLowerCase().includes(card.unit.toLowerCase()) && !rawTarget!.includes('%') ? ` ${card.unit}` : ''}`
    : `Target ${year}: Belum Ditetapkan`;

  const numCap = parseNumericMetric(rawCapaian);
  const numTgt = parseNumericMetric(rawTarget);
  const percent =
    numCap !== null && numTgt !== null && numTgt > 0
      ? Math.round((numCap / numTgt) * 1000) / 10
      : undefined;

  let status = card.status;
  if (percent !== undefined) {
    status = percent >= 80 ? 'On Track' : percent >= 50 ? 'Perlu Percepatan' : 'Butuh Perhatian';
  } else if (isEmptyMetric(rawCapaian)) {
    status = year > 2026 ? 'Terjadwal' : 'Belum Diisi';
  }

  return {
    value,
    target,
    percent,
    status,
  };
}
