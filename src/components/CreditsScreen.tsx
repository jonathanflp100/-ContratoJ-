import { useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  Coins,
  ExternalLink,
  Loader2,
  X,
} from 'lucide-react';
import type { TranslationDictionary } from '../i18n/translations';
import { CREDIT_PACKAGES, formatCurrency } from '../services/storage';
import type {
  BillingInfo,
  CountryCode,
  CreditLot,
  CreditPackage,
  CreditTransaction,
  Locale,
  PlanId,
} from '../types';

export interface CheckoutLinks {
  autonomo: string;
  empresarial: string;
  extra: string;
}

interface CreditsScreenProps {
  t: TranslationDictionary;
  locale: Locale;
  defaultCountry: CountryCode;
  credits: number;
  transactions: CreditTransaction[];
  billing?: BillingInfo;
  userEmail: string;
  /** Kiwify checkout links (empty = not configured). */
  checkout: CheckoutLinks | null;
  /** Test purchase without payment (demo account / dev server). */
  simulatedPayments: boolean;
  onPurchase: (
    pkg: CreditPackage,
    country: CountryCode,
    paymentMethod: string,
    packageLabel: string
  ) => Promise<string | null> | void;
}

const COPY = {
  'pt-BR': {
    title: 'Planos e créditos',
    subtitle: 'Cada contrato finalizado ou enviado para assinatura usa 1 crédito. Rascunho não gasta.',
    balance: 'Saldo disponível',
    expiring: (n: number, d: string) => `${n} crédito${n === 1 ? '' : 's'} vence${n === 1 ? '' : 'm'} em ${d}`,
    planActive: (d: string) => `Plano Empresarial ativo · renova em ${d}`,
    planLate: 'Plano Empresarial com pagamento atrasado — regularize na Kiwify para não perder a renovação.',
    planCanceled: (d: string) => `Plano Empresarial cancelado · créditos do mês valem até ${d}`,
    plansTitle: 'Escolha seu plano',
    perMonth: '/ mês',
    perContract: 'por contrato',
    buy: 'Comprar',
    subscribe: 'Assinar',
    plans: {
      autonomo: {
        name: 'Autônomo',
        audience: 'Corretores autônomos e profissionais liberais',
        bullets: ['10 contratos', 'Créditos válidos por 12 meses', 'Assinatura pelo WhatsApp e cofre de contratos'],
      },
      empresarial: {
        name: 'Empresarial',
        audience: 'Imobiliárias, escritórios de advocacia e empresas',
        bullets: [
          '50 contratos por mês',
          'Sobrou? Até 25 passam para o mês seguinte',
          'Equipe, vencimentos e relatórios',
        ],
      },
      extra: {
        name: 'Contrato extra',
        audience: 'Exclusivo do plano Empresarial',
        bullets: ['1 contrato', 'Válido por 12 meses', 'Para quando os 50 do mês não bastarem'],
      },
    } as Record<PlanId, { name: string; audience: string; bullets: string[] }>,
    extraLocked: 'Disponível só para quem assina o Empresarial',
    upsellTitle: 'Faz mais de 25 contratos por mês?',
    upsellText:
      'No Empresarial cada contrato sai a R$ 4,96 — metade do Autônomo (R$ 9,70). E você ainda pode comprar contratos extras a R$ 6.',
    upsellCta: 'Conhecer o Empresarial',
    rulesTitle: 'Regras dos créditos',
    rules: [
      'Autônomo: os 10 créditos valem por 12 meses a partir da compra.',
      'Empresarial: 50 créditos por mês. Na renovação, o que sobrar passa para o mês seguinte até o limite de 25 créditos, válidos só por mais 1 mês (a sobra não passa de novo).',
      'Contrato extra: R$ 6,00 cada, válido por 12 meses, exclusivo para quem assina o Empresarial.',
      'O sistema sempre usa primeiro os créditos que vencem antes.',
      'Créditos vencidos não são devolvidos nem convertidos em dinheiro.',
      'Cancelando o Empresarial, os créditos do mês já pago continuam valendo até o fim do mês.',
    ],
    lotsTitle: 'Seus créditos e validades',
    lotsEmpty: 'Você ainda não tem créditos ativos.',
    noExpiry: 'sem validade',
    until: 'até',
    sources: {
      welcome: 'Boas-vindas',
      autonomo: 'Plano Autônomo',
      empresarial: 'Empresarial (mês atual)',
      rollover: 'Sobra do mês anterior',
      extra: 'Contrato extra',
      bonus: 'Bônus',
      manual: 'Cortesia',
      legacy: 'Saldo anterior',
    } as Record<CreditLot['source'], string>,
    historyTitle: 'Extrato',
    historyEmpty: 'Nenhuma movimentação ainda.',
    modalTitle: 'Antes de pagar',
    agree: 'Li e concordo com as regras dos créditos',
    emailNote: (e: string) =>
      `Use o mesmo e-mail da sua conta na hora de pagar: ${e}. É por ele que os créditos caem na sua conta (em até 1 minuto depois da aprovação).`,
    goPay: 'Ir para o pagamento',
    simulate: 'Confirmar compra de teste',
    simulatedNote: 'Ambiente de teste: nenhuma cobrança real será feita.',
    unavailable: 'O pagamento online ainda não está ativo. Fale com o suporte para contratar.',
    afterPay:
      'Pagamento aberto em outra aba. Assim que a Kiwify aprovar, os créditos aparecem aqui (atualize a página se precisar).',
    success: 'Créditos adicionados!',
    cancel: 'Cancelar',
  },
  'es-PY': {
    title: 'Planes y créditos',
    subtitle: 'Cada contrato finalizado o enviado a firmar usa 1 crédito. Los borradores no gastan.',
    balance: 'Saldo disponible',
    expiring: (n: number, d: string) => `${n} crédito${n === 1 ? '' : 's'} vence${n === 1 ? '' : 'n'} el ${d}`,
    planActive: (d: string) => `Plan Empresarial activo · se renueva el ${d}`,
    planLate: 'Plan Empresarial con pago atrasado — regularizá en Kiwify para no perder la renovación.',
    planCanceled: (d: string) => `Plan Empresarial cancelado · créditos del mes válidos hasta ${d}`,
    plansTitle: 'Elegí tu plan',
    perMonth: '/ mes',
    perContract: 'por contrato',
    buy: 'Comprar',
    subscribe: 'Suscribirme',
    plans: {
      autonomo: {
        name: 'Autónomo',
        audience: 'Corredores independientes y profesionales',
        bullets: ['10 contratos', 'Créditos válidos por 12 meses', 'Firma por WhatsApp y bóveda de contratos'],
      },
      empresarial: {
        name: 'Empresarial',
        audience: 'Inmobiliarias, estudios jurídicos y empresas',
        bullets: ['50 contratos por mes', '¿Sobró? Hasta 25 pasan al mes siguiente', 'Equipo, vencimientos e informes'],
      },
      extra: {
        name: 'Contrato extra',
        audience: 'Exclusivo del plan Empresarial',
        bullets: ['1 contrato', 'Válido por 12 meses', 'Para cuando los 50 del mes no alcancen'],
      },
    } as Record<PlanId, { name: string; audience: string; bullets: string[] }>,
    extraLocked: 'Disponible solo para quienes tienen el Empresarial',
    upsellTitle: '¿Hacés más de 25 contratos por mes?',
    upsellText:
      'En el Empresarial cada contrato sale R$ 4,96 — la mitad del Autónomo (R$ 9,70). Y además podés comprar contratos extra a R$ 6.',
    upsellCta: 'Conocer el Empresarial',
    rulesTitle: 'Reglas de los créditos',
    rules: [
      'Autónomo: los 10 créditos valen por 12 meses desde la compra.',
      'Empresarial: 50 créditos por mes. En la renovación, lo que sobre pasa al mes siguiente hasta 25 créditos, válidos solo por 1 mes más (lo que sobró no vuelve a pasar).',
      'Contrato extra: R$ 6,00 cada uno, válido por 12 meses, exclusivo para quienes tienen el Empresarial.',
      'El sistema siempre usa primero los créditos que vencen antes.',
      'Los créditos vencidos no se devuelven ni se convierten en dinero.',
      'Si cancelás el Empresarial, los créditos del mes ya pagado siguen valiendo hasta fin de mes.',
    ],
    lotsTitle: 'Tus créditos y vencimientos',
    lotsEmpty: 'Todavía no tenés créditos activos.',
    noExpiry: 'sin vencimiento',
    until: 'hasta',
    sources: {
      welcome: 'Bienvenida',
      autonomo: 'Plan Autónomo',
      empresarial: 'Empresarial (mes actual)',
      rollover: 'Sobrante del mes anterior',
      extra: 'Contrato extra',
      bonus: 'Bono',
      manual: 'Cortesía',
      legacy: 'Saldo anterior',
    } as Record<CreditLot['source'], string>,
    historyTitle: 'Movimientos',
    historyEmpty: 'Todavía no hay movimientos.',
    modalTitle: 'Antes de pagar',
    agree: 'Leí y acepto las reglas de los créditos',
    emailNote: (e: string) =>
      `Usá el mismo correo de tu cuenta al pagar: ${e}. Con él los créditos llegan a tu cuenta (hasta 1 minuto después de aprobado).`,
    goPay: 'Ir al pago',
    simulate: 'Confirmar compra de prueba',
    simulatedNote: 'Entorno de prueba: no se hará ningún cobro real.',
    unavailable: 'El pago online todavía no está activo. Hablá con soporte para contratar.',
    afterPay:
      'El pago se abrió en otra pestaña. Cuando Kiwify lo apruebe, los créditos aparecen aquí (actualizá la página si hace falta).',
    success: '¡Créditos agregados!',
    cancel: 'Cancelar',
  },
};

function checkoutUrl(base: string, email: string): string {
  try {
    const url = new URL(base);
    if (email && !url.searchParams.has('email')) url.searchParams.set('email', email);
    return url.toString();
  } catch {
    return base;
  }
}

export function CreditsScreen({
  t,
  locale,
  credits,
  transactions,
  billing,
  userEmail,
  checkout,
  simulatedPayments,
  onPurchase,
}: CreditsScreenProps) {
  const c = COPY[locale === 'es-PY' ? 'es-PY' : 'pt-BR'];
  const lang = locale === 'es-PY' ? 'es-PY' : 'pt-BR';
  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(lang);

  const [selected, setSelected] = useState<CreditPackage | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const now = new Date().toISOString();
  const activeLots = (billing?.lots || [])
    .filter((l) => l.remaining > 0 && (!l.expiresAt || l.expiresAt > now))
    .sort((a, b) => (a.expiresAt || '9999').localeCompare(b.expiresAt || '9999'));
  const plan = billing?.plan || null;

  const openModal = (pkg: CreditPackage) => {
    setSelected(pkg);
    setAgreed(false);
    setErrorMsg(null);
  };

  const handleConfirm = async () => {
    if (!selected || !agreed || busy) return;
    const link = checkout?.[selected.id];
    if (link) {
      window.open(checkoutUrl(link, userEmail), '_blank', 'noopener');
      setSelected(null);
      setInfoMsg(c.afterPay);
      return;
    }
    if (!simulatedPayments) {
      setErrorMsg(c.unavailable);
      return;
    }
    setBusy(true);
    try {
      const error = await onPurchase(selected, 'BR', 'Pix', c.plans[selected.id].name);
      setSelected(null);
      if (error) {
        setErrorMsg(error);
        return;
      }
      setSuccessMsg(c.success);
      setTimeout(() => setSuccessMsg(null), 4000);
    } finally {
      setBusy(false);
    }
  };

  const isEmpresarial = Boolean(plan && plan.status !== 'canceled');
  const canPay = (pkg: CreditPackage) =>
    (pkg.id !== 'extra' || isEmpresarial) && (Boolean(checkout?.[pkg.id]) || simulatedPayments);
  const scrollToEmpresarial = () =>
    document.getElementById('plano-empresarial')?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">{c.title}</h1>
        <p className="text-sm text-slate-600 mt-1">{c.subtitle}</p>
      </div>

      {/* Saldo */}
      <section className="bg-navy-900 text-white rounded-2xl p-6 space-y-3">
        <p className="text-xs font-medium text-slate-300">{c.balance}</p>
        <div className="flex items-baseline gap-2.5">
          <span className="text-4xl font-bold tabular-nums">{credits}</span>
          <span className="text-sm font-medium text-emerald-400">
            {credits === 1 ? t.common.creditSingular : t.common.creditsUnit}
          </span>
        </div>
        {billing?.nextExpiring && (
          <p className="inline-flex items-center gap-2 text-xs sm:text-sm text-amber-200">
            <CalendarClock className="h-4 w-4 shrink-0" />
            {c.expiring(billing.nextExpiring.amount, fmtDate(billing.nextExpiring.expiresAt))}
          </p>
        )}
        {plan && (
          <p className="text-xs sm:text-sm text-slate-300">
            {plan.status === 'active'
              ? c.planActive(fmtDate(plan.currentPeriodEnd))
              : plan.status === 'late'
                ? c.planLate
                : c.planCanceled(fmtDate(plan.currentPeriodEnd))}
          </p>
        )}
      </section>

      {errorMsg && (
        <div role="alert" className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm font-medium text-red-800">
          {errorMsg}
        </div>
      )}
      {infoMsg && (
        <div role="status" className="bg-sky-50 border border-sky-200 rounded-xl px-4 py-3 text-sm text-sky-900">
          {infoMsg}
        </div>
      )}
      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-sm font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {!isEmpresarial && (
        <section className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-emerald-900">{c.upsellTitle}</p>
            <p className="text-sm text-emerald-900/80">{c.upsellText}</p>
          </div>
          <button
            type="button"
            onClick={scrollToEmpresarial}
            className="shrink-0 min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
          >
            {c.upsellCta}
          </button>
        </section>
      )}

      {/* Planos */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-navy-900">{c.plansTitle}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {CREDIT_PACKAGES.map((pkg) => {
            const copy = c.plans[pkg.id];
            const featured = pkg.id === 'empresarial';
            const unit = pkg.priceBRL / pkg.credits;
            return (
              <div
                key={pkg.id}
                id={`plano-${pkg.id}`}
                className={`bg-white rounded-2xl p-6 border flex flex-col justify-between gap-6 ${
                  featured ? 'border-emerald-600 ring-1 ring-emerald-600/20' : 'border-slate-200'
                }`}
              >
                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-medium text-emerald-700">{copy.audience}</p>
                    <h3 className="text-xl font-bold text-navy-900 mt-1">{copy.name}</h3>
                  </div>
                  <div className="pt-2 border-t border-slate-100">
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-bold text-navy-900 tabular-nums">
                        {formatCurrency(pkg.priceBRL, 'BR')}
                      </span>
                      {pkg.isMonthly && <span className="text-xs text-slate-500">{c.perMonth}</span>}
                    </div>
                    {pkg.credits > 1 && (
                      <p className="text-xs text-slate-500 tabular-nums mt-1">
                        {formatCurrency(unit, 'BR')} {c.perContract}
                      </p>
                    )}
                  </div>
                  <ul className="space-y-2 text-xs text-slate-700">
                    {copy.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2">
                        <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => openModal(pkg)}
                  disabled={!canPay(pkg)}
                  title={canPay(pkg) ? undefined : c.unavailable}
                  className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    featured
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-navy-900 hover:bg-navy-800 text-white'
                  }`}
                >
                  {pkg.id === 'extra' && !isEmpresarial
                    ? c.extraLocked
                    : pkg.isMonthly
                      ? c.subscribe
                      : c.buy}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Regras (visíveis antes de pagar) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <h2 className="text-base font-semibold text-navy-900">{c.rulesTitle}</h2>
        <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
          {c.rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </section>

      {/* Lotes ativos */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-navy-900">{c.lotsTitle}</h2>
        {activeLots.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 text-sm text-slate-500">{c.lotsEmpty}</div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
            {activeLots.map((lot) => (
              <div key={lot.id} className="px-5 py-3.5 flex items-center justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-slate-800">{c.sources[lot.source] || lot.source}</p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {lot.expiresAt ? `${c.until} ${fmtDate(lot.expiresAt)}` : c.noExpiry}
                  </p>
                </div>
                <span className="font-mono font-semibold tabular-nums text-navy-900">
                  {lot.remaining}/{lot.amount}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Extrato */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-navy-900">{c.historyTitle}</h2>
        {transactions.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 text-sm text-slate-500">{c.historyEmpty}</div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
            {transactions.map((tx) => (
              <div key={tx.id} className="px-5 py-3.5 flex items-center justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-slate-800 truncate">{tx.description}</p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {fmtDate(tx.createdAt)}
                    {tx.priceDisplay ? ` · ${tx.priceDisplay}` : ''}
                    {tx.paymentMethod ? ` · ${tx.paymentMethod}` : ''}
                  </p>
                </div>
                <span
                  className={`font-mono font-semibold tabular-nums shrink-0 ${
                    tx.amount > 0 ? 'text-emerald-700' : 'text-slate-700'
                  }`}
                >
                  {tx.amount > 0 ? `+${tx.amount}` : tx.amount === 0 ? '·' : tx.amount}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Confirmação com as regras */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
        >
          <div className="bg-white w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Coins className="h-5 w-5 text-emerald-600" />
                <h3 className="text-lg font-bold text-navy-900">{c.modalTitle}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label={t.common.close}
                className="min-h-[38px] min-w-[38px] rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-navy-900">{c.plans[selected.id].name}</p>
                <p className="text-xs text-slate-500 tabular-nums">{c.plans[selected.id].bullets[0]}</p>
              </div>
              <p className="text-lg font-bold text-navy-900 tabular-nums">
                {formatCurrency(selected.priceBRL, 'BR')}
                {selected.isMonthly && <span className="text-xs font-normal text-slate-500"> {c.perMonth}</span>}
              </p>
            </div>

            <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-5">
              {c.rules.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>

            {checkout?.[selected.id] ? (
              <p className="flex gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{c.emailNote(userEmail)}</span>
              </p>
            ) : (
              <p className="text-xs text-slate-500">{c.simulatedNote}</p>
            )}

            <label className="flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-emerald-600"
              />
              <span>{c.agree}</span>
            </label>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
              >
                {c.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={!agreed || busy}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer inline-flex items-center justify-center gap-2"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {checkout?.[selected.id] ? (
                  <>
                    {c.goPay} <ExternalLink className="h-4 w-4" />
                  </>
                ) : (
                  c.simulate
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
