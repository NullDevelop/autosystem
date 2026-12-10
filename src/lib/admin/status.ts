import { addDays, subDays } from "date-fns";
import type { Plan, Prisma } from "@/generated/prisma/client";
import { getTrialStart, type TrialUser } from "@/utils/permissions/access";
import { TRIAL_DAYS } from "@/utils/permissions/trial-limits";

/** Filtros de situação do painel, traduzidos para consultas no banco. */

export const ENDING_SOON_DAYS = 7;
/** Folga para o webhook de renovação chegar antes de chamar de atraso. */
const PAST_DUE_TOLERANCE_DAYS = 3;

export const ACCESS_FILTERS = [
  { value: "active", label: "Assinantes" },
  { value: "trial", label: "Em teste" },
  { value: "bonus", label: "Meses grátis" },
  { value: "past_due", label: "Pagamento atrasado" },
  { value: "no_access", label: "Sem acesso" },
  { value: "expired", label: "Expirados" },
  { value: "blocked", label: "Bloqueados" },
] as const;
export type AccessFilter = (typeof ACCESS_FILTERS)[number]["value"];

const PLAN_VALUES: Plan[] = ["BASIC", "PLUS", "PROFESSIONAL"];

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export function parseAccessFilter(value: string | string[] | undefined) {
  return ACCESS_FILTERS.find((f) => f.value === first(value))?.value;
}

export function parsePlanFilter(value: string | string[] | undefined) {
  return PLAN_VALUES.find((plan) => plan === first(value));
}

/** Mesma regra de isPaidActive(), em forma de consulta. */
export function paidWhere(now: Date): Prisma.SubscriptionWhereInput {
  return {
    status: "active",
    OR: [
      { abacatepaySubscriptionId: { not: null } },
      { currentPeriodEnd: null },
      { currentPeriodEnd: { gt: now } },
    ],
  };
}

/** O contrário de paidWhere (escrito à parte por causa dos campos nulos). */
export function notPaidWhere(now: Date): Prisma.SubscriptionWhereInput {
  return {
    OR: [
      { status: null },
      { status: { not: "active" } },
      { abacatepaySubscriptionId: null, currentPeriodEnd: { lte: now } },
    ],
  };
}

/** Sem assinatura paga e sem meses grátis: vale a regra do teste. */
function freeUserWhere(now: Date): Prisma.UserWhereInput {
  return {
    OR: [
      { subscription: { is: null } },
      {
        subscription: {
          is: {
            AND: [
              notPaidWhere(now),
              { OR: [{ bonusUntil: null }, { bonusUntil: { lte: now } }] },
            ],
          },
        },
      },
    ],
  };
}

export function accessWhere(
  filter: AccessFilter,
  now: Date,
): Prisma.UserWhereInput {
  const cutoff = subDays(now, TRIAL_DAYS);

  switch (filter) {
    case "blocked":
      return { blockedAt: { not: null } };
    case "active":
      return { blockedAt: null, subscription: { is: paidWhere(now) } };
    case "bonus":
      return {
        blockedAt: null,
        subscription: {
          is: { AND: [notPaidWhere(now), { bonusUntil: { gt: now } }] },
        },
      };
    case "past_due":
      return {
        blockedAt: null,
        subscription: {
          is: {
            status: "active",
            abacatepaySubscriptionId: { not: null },
            currentPeriodEnd: { lt: subDays(now, PAST_DUE_TOLERANCE_DAYS) },
          },
        },
      };
    case "trial":
      return {
        blockedAt: null,
        AND: [
          freeUserWhere(now),
          {
            OR: [
              { trialStartedAt: { gt: cutoff } },
              { trialStartedAt: null, createdAt: { gt: cutoff } },
            ],
          },
        ],
      };
    case "expired":
      return {
        blockedAt: null,
        AND: [
          freeUserWhere(now),
          {
            OR: [
              { trialStartedAt: { lte: cutoff } },
              { trialStartedAt: null, createdAt: { lte: cutoff } },
            ],
          },
        ],
      };
    case "no_access":
      return {
        OR: [accessWhere("blocked", now), accessWhere("expired", now)],
      };
  }
}

export function trialDaysLeft(user: TrialUser, now: Date = new Date()) {
  const end = addDays(getTrialStart(user), TRIAL_DAYS);
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86_400_000));
}
