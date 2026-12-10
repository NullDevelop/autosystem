import { describe, expect, it } from "vitest";
import {
  accessWhere,
  parseAccessFilter,
  parsePlanFilter,
  trialDaysLeft,
} from "@/lib/admin/status";
import { isPaidActive, resolveAccess } from "@/utils/permissions/access";

const NOW = new Date("2026-10-22T12:00:00.000Z");
const day = (days: number) => new Date(NOW.getTime() + days * 86_400_000);
const manual = {
  plan: "PLUS" as const,
  status: "active",
  currentPeriodEnd: null as Date | null,
  bonusUntil: null,
  abacatepaySubscriptionId: null as string | null,
};

describe("assinatura liberada pelo painel", () => {
  it("vence na data, voltando para a regra do teste", () => {
    const expired = { ...manual, currentPeriodEnd: day(-1) };
    expect(isPaidActive(expired, NOW)).toBe(false);
    expect(resolveAccess({ createdAt: day(-100) }, expired, NOW).kind).toBe("EXPIRED");
  });

  it("vale enquanto não venceu, ou sem vencimento", () => {
    expect(isPaidActive({ ...manual, currentPeriodEnd: day(1) }, NOW)).toBe(true);
    expect(isPaidActive(manual, NOW)).toBe(true);
  });

  it("cobrança da AbacatePay continua valendo pelo status", () => {
    const gateway = { ...manual, abacatepaySubscriptionId: "subs_1", currentPeriodEnd: day(-10) };
    expect(isPaidActive(gateway, NOW)).toBe(true);
  });
});

describe("filtros", () => {
  it("aceita só valores conhecidos", () => {
    expect(parseAccessFilter("past_due")).toBe("past_due");
    expect(parseAccessFilter("hack")).toBeUndefined();
    expect(parsePlanFilter("PLUS")).toBe("PLUS");
    expect(parsePlanFilter(["BASIC", "PLUS"])).toBe("BASIC");
    expect(parsePlanFilter("OURO")).toBeUndefined();
  });

  it("bloqueado é quem tem data de bloqueio", () => {
    expect(accessWhere("blocked", NOW)).toEqual({ blockedAt: { not: null } });
  });

  it("sem acesso junta bloqueados e expirados", () => {
    expect(accessWhere("no_access", NOW)).toEqual({
      OR: [accessWhere("blocked", NOW), accessWhere("expired", NOW)],
    });
  });

  it("atraso considera só a cobrança automática, com 3 dias de tolerância", () => {
    expect(accessWhere("past_due", NOW)).toEqual({
      blockedAt: null,
      subscription: {
        is: {
          status: "active",
          abacatepaySubscriptionId: { not: null },
          currentPeriodEnd: { lt: day(-3) },
        },
      },
    });
  });
});

describe("trialDaysLeft", () => {
  it("conta os dias que faltam, arredondando para cima", () => {
    expect(trialDaysLeft({ createdAt: day(-27.5) }, NOW)).toBe(3);
    expect(trialDaysLeft({ createdAt: day(-40) }, NOW)).toBe(0);
  });
});
