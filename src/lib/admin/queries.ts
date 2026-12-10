import { subDays } from "date-fns";
import type { Plan, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { TRIAL_DAYS } from "@/utils/permissions/trial-limits";
import { computeMrr, countByPlan } from "./metrics";
import {
  type AccessFilter,
  accessWhere,
  ENDING_SOON_DAYS,
  notPaidWhere,
  paidWhere,
} from "./status";

/**
 * Consultas do painel administrativo.
 *
 * ATENÇÃO: estas consultas atravessam todas as oficinas de propósito. Só devem ser
 * importadas por páginas/ações que chamam requireAdmin()/requireAdminPage() antes.
 */

type Paging = { skip: number; take: number };

export async function getOverview() {
  const now = new Date();
  const trialCutoff = subDays(now, TRIAL_DAYS);
  const since30 = subDays(now, 30);
  const paid = { type: { in: ["completed", "renewed"] } };
  const notPaid = notPaidWhere(now);

  const [
    totalUsers,
    newUsers30,
    totalOrganizations,
    newOrganizations30,
    activeSubscriptions,
    trialUsers,
    bonusUsers,
    blockedUsers,
    referredUsers,
    rewardedUsers,
    pastDueUsers,
    revenue30,
    revenueTotal,
    recentUsers,
    recentEvents,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: since30 } } }),
    prisma.organization.count(),
    prisma.organization.count({ where: { createdAt: { gte: since30 } } }),
    prisma.subscription.findMany({
      where: paidWhere(now),
      select: { plan: true, pendingInterval: true },
    }),
    prisma.user.count({
      where: {
        AND: [
          {
            OR: [
              { trialStartedAt: { gt: trialCutoff } },
              { trialStartedAt: null, createdAt: { gt: trialCutoff } },
            ],
          },
          {
            OR: [
              { subscription: { is: null } },
              { subscription: { is: notPaid } },
            ],
          },
        ],
      },
    }),
    prisma.subscription.count({
      where: { bonusUntil: { gt: now }, ...notPaid },
    }),
    prisma.user.count({ where: { blockedAt: { not: null } } }),
    prisma.user.count({ where: { referredById: { not: null } } }),
    prisma.user.count({ where: { referralRewardedAt: { not: null } } }),
    prisma.user.count({ where: accessWhere("past_due", now) }),
    prisma.billingEvent.aggregate({
      _sum: { amount: true },
      where: { ...paid, createdAt: { gte: since30 } },
    }),
    prisma.billingEvent.aggregate({ _sum: { amount: true }, where: paid }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, name: true, email: true, createdAt: true },
    }),
    prisma.billingEvent.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
  ]);

  return {
    totalUsers,
    newUsers30,
    totalOrganizations,
    newOrganizations30,
    activeCount: activeSubscriptions.length,
    byPlan: countByPlan(activeSubscriptions),
    mrr: computeMrr(activeSubscriptions),
    trialUsers,
    bonusUsers,
    blockedUsers,
    referredUsers,
    rewardedUsers,
    pastDueUsers,
    revenue30Cents: revenue30._sum.amount ?? 0,
    revenueTotalCents: revenueTotal._sum.amount ?? 0,
    recentUsers,
    recentEvents,
  };
}

/** Listas da visão geral que pedem ação: teste acabando e contas sem acesso. */
export async function getAttention() {
  const now = new Date();
  const select = {
    id: true,
    name: true,
    email: true,
    createdAt: true,
    trialStartedAt: true,
    blockedAt: true,
    members: {
      take: 1,
      select: { organization: { select: { id: true, name: true } } },
    },
  } satisfies Prisma.UserSelect;

  const endingWhere: Prisma.UserWhereInput = {
    AND: [
      accessWhere("trial", now),
      // começou há pelo menos (30 - 7) dias: faltam no máximo 7
      {
        OR: [
          {
            trialStartedAt: {
              lte: subDays(now, TRIAL_DAYS - ENDING_SOON_DAYS),
            },
          },
          {
            trialStartedAt: null,
            createdAt: { lte: subDays(now, TRIAL_DAYS - ENDING_SOON_DAYS) },
          },
        ],
      },
    ],
  };
  const noAccessWhere = accessWhere("no_access", now);

  const [endingSoon, endingSoonTotal, noAccess, noAccessTotal] =
    await Promise.all([
      prisma.user.findMany({ where: endingWhere, select }),
      prisma.user.count({ where: endingWhere }),
      prisma.user.findMany({
        where: noAccessWhere,
        orderBy: { createdAt: "desc" },
        take: 6,
        select,
      }),
      prisma.user.count({ where: noAccessWhere }),
    ]);

  // o início do teste pode estar em duas colunas, então a ordem é feita aqui
  const start = (u: { trialStartedAt: Date | null; createdAt: Date }) =>
    (u.trialStartedAt ?? u.createdAt).getTime();

  return {
    endingSoon: [...endingSoon].sort((a, b) => start(a) - start(b)).slice(0, 6),
    endingSoonTotal,
    noAccess,
    noAccessTotal,
  };
}

type Filters = { q?: string; status?: AccessFilter; plan?: Plan };

/** Filtros de situação e plano, aplicados sobre a conta do usuário. */
function userFilters({ status, plan }: Filters): Prisma.UserWhereInput[] {
  const now = new Date();
  const where: Prisma.UserWhereInput[] = [];
  if (status) where.push(accessWhere(status, now));
  if (plan) {
    where.push({ subscription: { is: { ...paidWhere(now), plan } } });
  }
  return where;
}

export async function listOrganizations({
  q,
  status,
  plan,
  skip,
  take,
}: Paging & Filters) {
  const term = q?.trim();
  const search: Prisma.OrganizationWhereInput = term
    ? {
        OR: [
          { name: { contains: term, mode: "insensitive" } },
          { slug: { contains: term, mode: "insensitive" } },
          { cnpj: { contains: term } },
          {
            members: {
              some: {
                user: { email: { contains: term, mode: "insensitive" } },
              },
            },
          },
        ],
      }
    : {};
  const owner = userFilters({ status, plan });
  // a assinatura é da pessoa: a oficina herda a situação do dono
  const where: Prisma.OrganizationWhereInput = owner.length
    ? {
        ...search,
        AND: [{ members: { some: { role: "owner", user: { AND: owner } } } }],
      }
    : search;

  const [items, total] = await Promise.all([
    prisma.organization.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      include: {
        members: {
          where: { role: "owner" },
          take: 1,
          include: { user: { include: { subscription: true } } },
        },
        _count: {
          select: {
            customers: true,
            vehicles: true,
            budgets: true,
            serviceOrders: true,
          },
        },
      },
    }),
    prisma.organization.count({ where }),
  ]);

  return { items, total };
}

export async function getOrganizationDetail(id: string) {
  const organization = await prisma.organization.findUnique({
    where: { id },
    include: {
      members: { include: { user: { include: { subscription: true } } } },
      _count: {
        select: {
          customers: true,
          vehicles: true,
          budgets: true,
          serviceOrders: true,
          products: true,
        },
      },
    },
  });
  if (!organization) return null;

  const [income, recentBudgets] = await Promise.all([
    prisma.transaction.aggregate({
      _sum: { amount: true },
      where: { organizationId: id, type: "INCOME", status: "PAID" },
    }),
    prisma.budget.findMany({
      where: { organizationId: id },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, totalAmount: true, status: true, createdAt: true },
    }),
  ]);

  return {
    organization,
    paidIncome: income._sum.amount ?? 0,
    recentBudgets,
  };
}

export async function listUsers({
  q,
  status,
  plan,
  skip,
  take,
}: Paging & Filters) {
  const term = q?.trim();
  const search: Prisma.UserWhereInput = term
    ? {
        OR: [
          { email: { contains: term, mode: "insensitive" } },
          { name: { contains: term, mode: "insensitive" } },
        ],
      }
    : {};
  const filters = userFilters({ status, plan });
  const where: Prisma.UserWhereInput = filters.length
    ? { ...search, AND: filters }
    : search;

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      include: {
        subscription: true,
        members: {
          take: 1,
          include: { organization: { select: { id: true, name: true } } },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return { items, total };
}

export const SUBSCRIPTION_FILTERS = [
  "all",
  "active",
  "canceled",
  "bonus",
] as const;
export type SubscriptionFilter = (typeof SUBSCRIPTION_FILTERS)[number];

export function parseSubscriptionFilter(
  value: string | string[] | undefined,
): SubscriptionFilter {
  const raw = Array.isArray(value) ? value[0] : value;
  return SUBSCRIPTION_FILTERS.find((f) => f === raw) ?? "all";
}

export async function listSubscriptions({
  filter,
  skip,
  take,
}: Paging & { filter: SubscriptionFilter }) {
  const now = new Date();
  const where: Prisma.SubscriptionWhereInput =
    filter === "active"
      ? paidWhere(now)
      : filter === "canceled"
        ? { status: "canceled" }
        : filter === "bonus"
          ? { bonusUntil: { gt: now } }
          : {};

  const [items, total] = await Promise.all([
    prisma.subscription.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip,
      take,
      include: { user: { select: { id: true, name: true, email: true } } },
    }),
    prisma.subscription.count({ where }),
  ]);

  return { items, total };
}

async function emailsByUserId(ids: (string | null)[]) {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (unique.length === 0) return new Map<string, { email: string; name: string | null }>();

  const users = await prisma.user.findMany({
    where: { id: { in: unique } },
    select: { id: true, email: true, name: true },
  });
  return new Map(users.map((u) => [u.id, { email: u.email, name: u.name }]));
}

export async function listBillingEvents({ skip, take }: Paging) {
  const [events, total] = await Promise.all([
    prisma.billingEvent.findMany({
      orderBy: { createdAt: "desc" },
      skip,
      take,
    }),
    prisma.billingEvent.count(),
  ]);

  const users = await emailsByUserId(events.map((e) => e.userId));
  return {
    items: events.map((e) => ({
      ...e,
      user: e.userId ? (users.get(e.userId) ?? null) : null,
    })),
    total,
  };
}

export async function listAuditLogs({ skip, take }: Paging) {
  const [logs, total] = await Promise.all([
    prisma.adminAuditLog.findMany({
      orderBy: { createdAt: "desc" },
      skip,
      take,
    }),
    prisma.adminAuditLog.count(),
  ]);

  const admins = await emailsByUserId(logs.map((l) => l.adminId));
  return {
    items: logs.map((l) => ({ ...l, admin: admins.get(l.adminId) ?? null })),
    total,
  };
}
