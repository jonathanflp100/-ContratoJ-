import crypto from 'crypto';
import type { BillingPlanState, CreditLot, CreditTransaction, PlanId } from '../src/types/index.ts';
import {
  PLAN_RULES,
  addDays,
  addMonths,
  availableCredits,
  buildBillingInfo,
  collectExpired,
  grantLot,
  pruneLots,
  revokeOrder,
  startEmpresarialPeriod,
} from './credits.ts';
import type { BillingEventRecord, Store, WorkspaceRow } from './store.ts';

/* ------------------------------------------------------------------ */
/* Normalized payment event                                            */
/* ------------------------------------------------------------------ */

export type BillingAction = 'approved' | 'renewed' | 'refunded' | 'canceled' | 'late' | 'ignored';

export interface NormalizedBillingEvent {
  key: string;
  action: BillingAction;
  /** autonomo | empresarial | extra | manual */
  plan: PlanId | 'manual' | null;
  /** For extra/manual: how many credits. */
  credits?: number;
  /** For manual grants: validity in days. */
  days?: number;
  orderId: string;
  subscriptionId?: string;
  email: string;
  label: string;
  priceDisplay?: string;
  paymentMethod?: string;
}

/* ------------------------------------------------------------------ */
/* Kiwify                                                              */
/* ------------------------------------------------------------------ */

/**
 * Kiwify sends ?signature=<HMAC-SHA1 hex of the RAW body, keyed with the
 * webhook token>. Must be computed on the bytes received, before JSON.parse.
 */
export function verifyKiwifySignature(rawBody: Buffer, signature: string, token: string): boolean {
  if (!token || !signature) return false;
  const expected = crypto.createHmac('sha1', token).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(signature).trim().toLowerCase(), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * KIWIFY_PRODUCT_MAP='{"<product_id>":"autonomo","<id2>":"empresarial","<id3>":"extra:1","<id4>":"extra:5"}'
 * Without a map entry, the product name is used as a fallback
 * ("Autônomo", "Empresarial", "Extra").
 */
export function parseProductMap(raw: string | undefined): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    console.error('[billing] KIWIFY_PRODUCT_MAP não é um JSON válido.');
    return {};
  }
}

function resolvePlan(
  productId: string,
  productName: string,
  map: Record<string, string>
): { plan: PlanId | null; credits?: number } {
  const mapped = map[productId];
  const source = (mapped || productName || '').toLowerCase();
  const n = (txt: string) => txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const s = n(source);
  if (s.startsWith('extra') || (!mapped && s.includes('extra'))) {
    const m = s.match(/extra[:\s-]*(\d+)/) || s.match(/(\d+)\s*contratos?/);
    return { plan: 'extra', credits: Math.max(1, Math.min(500, m ? Number(m[1]) : 1)) };
  }
  if (s.includes('empresarial')) return { plan: 'empresarial' };
  if (s.includes('autonomo')) return { plan: 'autonomo' };
  return { plan: null };
}

function str(v: unknown): string {
  return v === undefined || v === null ? '' : String(v);
}

export function normalizeKiwifyEvent(
  body: Record<string, unknown>,
  productMap: Record<string, string>
): NormalizedBillingEvent | null {
  const type = str(body.webhook_event_type || body.event || body.type).toLowerCase();
  const status = str(body.order_status).toLowerCase();
  const product = (body.Product || body.product || {}) as Record<string, unknown>;
  const customer = (body.Customer || body.customer || {}) as Record<string, unknown>;
  const subscription = (body.Subscription || body.subscription || {}) as Record<string, unknown>;
  const commissions = (body.Commissions || {}) as Record<string, unknown>;

  const email = str(customer.email || body.email).trim().toLowerCase();
  const orderId = str(body.order_id || body.id);
  if (!email || !orderId) return null;

  const productId = str(product.product_id || product.id || body.product_id);
  const productName = str(product.product_name || product.name || body.product_name);
  const { plan, credits } = resolvePlan(productId, productName, productMap);

  let action: BillingAction = 'ignored';
  if (type === 'order_approved' || (!type && status === 'paid')) action = 'approved';
  else if (type === 'subscription_renewed') action = 'renewed';
  else if (type === 'order_refunded' || type === 'chargeback' || status === 'refunded' || status === 'chargedback')
    action = 'refunded';
  else if (type === 'subscription_canceled') action = 'canceled';
  else if (type === 'subscription_late') action = 'late';

  const amountCents = Number(commissions.charge_amount ?? body.charge_amount ?? NaN);
  return {
    key: `kiwify:${orderId}:${type || status || 'unknown'}`,
    action,
    plan,
    credits,
    orderId,
    subscriptionId: str(subscription.id || body.subscription_id) || undefined,
    email,
    label: productName || plan || 'Kiwify',
    priceDisplay: Number.isFinite(amountCents)
      ? `R$ ${(amountCents / 100).toFixed(2).replace('.', ',')}`
      : undefined,
    paymentMethod: str(body.payment_method) || undefined,
  };
}

/* ------------------------------------------------------------------ */
/* Applying events and keeping lots tidy                               */
/* ------------------------------------------------------------------ */

function txId() {
  return `tx_${crypto.randomBytes(6).toString('hex')}`;
}

/** Lots for a row; migrates accounts created before credit lots existed. */
export function lotsOf(row: WorkspaceRow): CreditLot[] {
  if (Array.isArray(row.meta.creditLots)) return row.meta.creditLots;
  if (row.credits > 0) {
    return [
      {
        id: 'lot_legacy',
        source: 'legacy',
        amount: row.credits,
        remaining: row.credits,
        grantedAt: row.updatedAt || new Date().toISOString(),
        expiresAt: null,
      },
    ];
  }
  return [];
}

/** Writes lots back and recomputes the derived balance + billing view. */
export function setLots(
  row: WorkspaceRow,
  lots: CreditLot[],
  now: string,
  plan: BillingPlanState | null | undefined = row.meta.plan
): WorkspaceRow {
  const pruned = pruneLots(lots, now);
  const credits = availableCredits(pruned, now);
  return {
    ...row,
    credits,
    meta: { ...row.meta, creditLots: pruned, plan: plan ?? null },
    data: {
      ...row.data,
      credits,
      transactions: row.transactions,
      billing: buildBillingInfo(pruned, plan ?? null, now),
    },
  };
}

/** Moves expired credits out of the balance (once) and logs it. */
export function refreshExpirations(row: WorkspaceRow, now: string): { row: WorkspaceRow; changed: boolean } {
  const { lots, expired } = collectExpired(lotsOf(row), now);
  const pt = row.data.locale !== 'es-PY';
  let transactions = row.transactions;
  if (expired.length > 0) {
    const total = expired.reduce((s, e) => s + e.amount, 0);
    transactions = [
      {
        id: txId(),
        companyId: row.data.company?.id || '',
        type: 'expired',
        amount: -total,
        description: pt ? `${total} crédito(s) venceram` : `${total} crédito(s) vencieron`,
        createdAt: now,
      },
      ...transactions,
    ];
  }
  const migrated = !Array.isArray(row.meta.creditLots);
  return {
    row: setLots({ ...row, transactions }, lots, now),
    changed: expired.length > 0 || migrated,
  };
}

export function applyBillingEvent(
  row: WorkspaceRow,
  ev: NormalizedBillingEvent,
  now: string
): { row: WorkspaceRow; note: string } {
  const pt = row.data.locale !== 'es-PY';
  const companyId = row.data.company?.id || '';
  let lots = lotsOf(row);
  let plan = row.meta.plan ?? null;
  const tx: CreditTransaction[] = [];
  const push = (t: Omit<CreditTransaction, 'id' | 'companyId' | 'createdAt'>) =>
    tx.push({ id: txId(), companyId, createdAt: now, ...t });
  let note = 'ok';

  if (ev.action === 'approved' || ev.action === 'renewed') {
    if (ev.plan === 'autonomo') {
      const r = PLAN_RULES.autonomo;
      lots = grantLot(lots, {
        source: 'autonomo',
        amount: r.credits,
        grantedAt: now,
        expiresAt: addMonths(now, r.validityMonths),
        orderId: ev.orderId,
      });
      push({
        type: 'purchase',
        amount: r.credits,
        description: pt
          ? `Plano Autônomo (+${r.credits}, válidos por 12 meses)`
          : `Plan Autónomo (+${r.credits}, válidos por 12 meses)`,
        packageId: 'autonomo',
        priceDisplay: ev.priceDisplay,
        paymentMethod: ev.paymentMethod,
      });
    } else if (ev.plan === 'extra') {
      const n = ev.credits || 1;
      lots = grantLot(lots, {
        source: 'extra',
        amount: n,
        grantedAt: now,
        expiresAt: addMonths(now, PLAN_RULES.extra.validityMonths),
        orderId: ev.orderId,
      });
      push({
        type: 'purchase',
        amount: n,
        description: pt ? `Contrato(s) extra (+${n})` : `Contrato(s) extra (+${n})`,
        packageId: 'extra',
        priceDisplay: ev.priceDisplay,
        paymentMethod: ev.paymentMethod,
      });
    } else if (ev.plan === 'empresarial') {
      // Kiwify can send order_approved AND subscription_renewed for the same
      // charge: never open two periods within 20 days.
      const recentPeriod =
        plan &&
        plan.status !== 'canceled' &&
        plan.currentPeriodStart > addDays(now, -20);
      if (recentPeriod) {
        if (plan) plan = { ...plan, status: 'active', subscriptionId: plan.subscriptionId || ev.subscriptionId };
        note = 'period-already-open';
      } else {
        const res = startEmpresarialPeriod(lots, now, ev.orderId);
        lots = res.lots;
        plan = {
          type: 'empresarial',
          status: 'active',
          subscriptionId: ev.subscriptionId || plan?.subscriptionId,
          currentPeriodStart: now,
          currentPeriodEnd: res.periodEnd,
        };
        if (res.rolledOver > 0) {
          push({
            type: 'rollover',
            amount: 0,
            description: pt
              ? `${res.rolledOver} crédito(s) do mês passado continuam por mais 1 mês`
              : `${res.rolledOver} crédito(s) del mes pasado siguen por 1 mes más`,
          });
        }
        push({
          type: 'purchase',
          amount: PLAN_RULES.empresarial.credits,
          description: pt
            ? `Plano Empresarial — ${PLAN_RULES.empresarial.credits} créditos do mês`
            : `Plan Empresarial — ${PLAN_RULES.empresarial.credits} créditos del mes`,
          packageId: 'empresarial',
          priceDisplay: ev.priceDisplay,
          paymentMethod: ev.paymentMethod,
        });
      }
    } else if (ev.plan === 'manual') {
      const n = ev.credits || 0;
      if (n > 0) {
        lots = grantLot(lots, {
          source: 'manual',
          amount: n,
          grantedAt: now,
          expiresAt: ev.days ? addDays(now, ev.days) : addMonths(now, 12),
          orderId: ev.orderId,
        });
        push({ type: 'bonus', amount: n, description: ev.label });
      }
    } else {
      note = 'unknown-product';
    }
  } else if (ev.action === 'refunded') {
    const res = revokeOrder(lots, ev.orderId);
    lots = res.lots;
    if (res.removed > 0) {
      push({
        type: 'refund',
        amount: -res.removed,
        description: pt ? `Reembolso/estorno (${ev.label})` : `Reembolso (${ev.label})`,
      });
    }
    if (ev.plan === 'empresarial' && plan) plan = { ...plan, status: 'canceled' };
  } else if (ev.action === 'canceled') {
    // Paid month stays usable until it ends; no renewal afterwards.
    if (plan) plan = { ...plan, status: 'canceled' };
  } else if (ev.action === 'late') {
    if (plan) plan = { ...plan, status: 'late' };
  } else {
    note = 'ignored';
  }

  const transactions = [...tx.reverse(), ...row.transactions];
  return { row: setLots({ ...row, transactions }, lots, now, plan), note };
}

/**
 * Applies every pending payment for this e-mail (purchases made before the
 * account existed, or while the server could not find the account).
 */
export async function applyPendingBillingEvents(
  store: Store,
  ownerId: string,
  email: string
): Promise<WorkspaceRow | null> {
  const pending = await store.listPendingBillingEvents(email);
  let row = await store.getWorkspace(ownerId);
  if (!row || pending.length === 0) return row;

  for (const ev of pending) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const current = await store.getWorkspace(ownerId);
      if (!current) return null;
      const now = new Date().toISOString();
      const { row: next } = applyBillingEvent(
        refreshExpirations(current, now).row,
        ev.payload as unknown as NormalizedBillingEvent,
        now
      );
      if (await store.saveWorkspace(next, current.version)) {
        await store.markBillingEventApplied(ev.key, now);
        row = next;
        break;
      }
    }
  }
  return row;
}

/** Records the event once and applies it right away if the account exists. */
export async function ingestBillingEvent(
  store: Store,
  ev: NormalizedBillingEvent
): Promise<'applied' | 'pending' | 'duplicate'> {
  const existing = await store.getBillingEvent(ev.key);
  if (existing?.appliedAt) return 'duplicate';
  if (!existing) {
    const record: BillingEventRecord = {
      key: ev.key,
      email: ev.email,
      payload: ev as unknown as Record<string, unknown>,
      appliedAt: null,
      createdAt: new Date().toISOString(),
    };
    const inserted = await store.insertBillingEvent(record);
    if (!inserted) {
      const again = await store.getBillingEvent(ev.key);
      if (again?.appliedAt) return 'duplicate';
    }
  }
  const row = await store.findByEmail(ev.email);
  if (!row) return 'pending';
  await applyPendingBillingEvents(store, row.ownerId, ev.email);
  return 'applied';
}
