import crypto from 'crypto';
import type { BillingInfo, BillingPlanState, CreditLot } from '../src/types/index.ts';

/**
 * Regras de créditos do ContratoJá (definidas em dez/2026):
 *
 * - Autônomo: pacote de 10 créditos, válidos por 12 meses.
 * - Empresarial: 50 créditos por mês. Na renovação, o que sobrar do mês
 *   passa para o mês seguinte até o limite de 25, válido só por mais 1 mês
 *   (o que já veio de sobra não passa de novo).
 * - Contrato extra: R$ 6 cada, válido por 12 meses — exclusivo do Empresarial
 *   (o Autônomo que precisar de mais compra outro pacote ou muda de plano).
 * - Gasto: sempre do lote que vence primeiro (FIFO por validade).
 */

export const PLAN_RULES = {
  autonomo: { credits: 10, validityMonths: 12, priceBRL: 97 },
  empresarial: { credits: 50, rolloverMax: 25, rolloverMonths: 1, priceBRL: 247.9 },
  extra: { credits: 1, validityMonths: 12, priceBRL: 6 },
  welcome: { credits: 2, validityDays: 30 },
  bonus: { validityMonths: 12 },
  /** Dias de tolerância depois do fim do mês do Empresarial (atraso no cartão). */
  graceDays: 3,
} as const;

export function lotId(): string {
  return `lot_${crypto.randomBytes(6).toString('hex')}`;
}

export function addMonths(iso: string, months: number): string {
  const d = new Date(iso);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  // 31/01 + 1 mês → 28/02 (não pula para março)
  if (d.getUTCDate() < day) d.setUTCDate(0);
  return d.toISOString();
}

export function addDays(iso: string, days: number): string {
  return new Date(new Date(iso).getTime() + days * 86_400_000).toISOString();
}

export function isLotActive(lot: CreditLot, now: string): boolean {
  return lot.remaining > 0 && (!lot.expiresAt || lot.expiresAt > now);
}

export function availableCredits(lots: CreditLot[], now: string): number {
  return lots.filter((l) => isLotActive(l, now)).reduce((sum, l) => sum + l.remaining, 0);
}

function byExpiry(a: CreditLot, b: CreditLot) {
  // Lotes sem validade ficam por último.
  if (!a.expiresAt && !b.expiresAt) return a.grantedAt.localeCompare(b.grantedAt);
  if (!a.expiresAt) return 1;
  if (!b.expiresAt) return -1;
  return a.expiresAt.localeCompare(b.expiresAt) || a.grantedAt.localeCompare(b.grantedAt);
}

/** Gasta `n` créditos do que vence primeiro. Retorna null se não houver saldo. */
export function consumeCredits(lots: CreditLot[], n: number, now: string): CreditLot[] | null {
  if (n <= 0) return lots;
  if (availableCredits(lots, now) < n) return null;
  const next = lots.map((l) => ({ ...l }));
  let left = n;
  for (const lot of next.filter((l) => isLotActive(l, now)).sort(byExpiry)) {
    if (left === 0) break;
    const take = Math.min(lot.remaining, left);
    lot.remaining -= take;
    left -= take;
  }
  return next;
}

export function grantLot(
  lots: CreditLot[],
  lot: Omit<CreditLot, 'id' | 'remaining'> & { remaining?: number }
): CreditLot[] {
  return [...lots, { id: lotId(), remaining: lot.remaining ?? lot.amount, ...lot }];
}

/**
 * Começo de um novo mês do Empresarial (primeira compra ou renovação).
 * Retorna os lotes novos e quanto passou de sobra.
 */
export function startEmpresarialPeriod(
  lots: CreditLot[],
  now: string,
  orderId?: string
): { lots: CreditLot[]; rolledOver: number; periodEnd: string } {
  const rules = PLAN_RULES.empresarial;
  let rolledOver = 0;
  const next = lots.map((l) => {
    if (l.source === 'empresarial' && isLotActive(l, now)) {
      rolledOver += l.remaining;
      // O lote do mês acabou; a sobra (até 25) vira um lote de "rollover".
      return { ...l, remaining: 0, expiresAt: l.expiresAt && l.expiresAt < now ? l.expiresAt : now };
    }
    return l;
  });
  rolledOver = Math.min(rolledOver, rules.rolloverMax);
  const periodEnd = addMonths(now, 1);

  let out = next;
  if (rolledOver > 0) {
    out = grantLot(out, {
      source: 'rollover',
      amount: rolledOver,
      grantedAt: now,
      expiresAt: addMonths(now, rules.rolloverMonths),
    });
  }
  out = grantLot(out, {
    source: 'empresarial',
    amount: rules.credits,
    grantedAt: now,
    expiresAt: addDays(periodEnd, PLAN_RULES.graceDays),
    orderId,
  });
  return { lots: out, rolledOver, periodEnd };
}

/** Remove o saldo restante de um lote (reembolso/chargeback). */
export function revokeOrder(lots: CreditLot[], orderId: string): { lots: CreditLot[]; removed: number } {
  let removed = 0;
  const next = lots.map((l) => {
    if (l.orderId !== orderId || l.remaining === 0) return l;
    removed += l.remaining;
    return { ...l, remaining: 0 };
  });
  return { lots: next, removed };
}

/** Lotes que venceram com saldo (para registrar no extrato uma única vez). */
export function collectExpired(
  lots: CreditLot[],
  now: string
): { lots: CreditLot[]; expired: { lot: CreditLot; amount: number }[] } {
  const expired: { lot: CreditLot; amount: number }[] = [];
  const next = lots.map((l) => {
    if (l.remaining > 0 && l.expiresAt && l.expiresAt <= now) {
      expired.push({ lot: l, amount: l.remaining });
      return { ...l, remaining: 0 };
    }
    return l;
  });
  return { lots: next, expired };
}

/** Lotes vazios há mais de 1 ano saem da lista (para o JSON não crescer para sempre). */
export function pruneLots(lots: CreditLot[], now: string): CreditLot[] {
  const cutoff = addMonths(now, -12);
  return lots.filter((l) => l.remaining > 0 || (l.expiresAt || l.grantedAt) > cutoff);
}

export function buildBillingInfo(
  lots: CreditLot[],
  plan: BillingPlanState | null,
  now: string
): BillingInfo {
  const active = lots.filter((l) => isLotActive(l, now) && l.expiresAt).sort(byExpiry);
  let nextExpiring: BillingInfo['nextExpiring'] = null;
  if (active.length > 0) {
    const first = active[0].expiresAt!.slice(0, 10);
    const sameDay = active.filter((l) => l.expiresAt!.slice(0, 10) === first);
    nextExpiring = {
      amount: sameDay.reduce((s, l) => s + l.remaining, 0),
      expiresAt: active[0].expiresAt!,
    };
  }
  return { lots, plan, nextExpiring };
}
