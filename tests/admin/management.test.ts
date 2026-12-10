import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock, resetPrismaMock } from "../mocks/prisma";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/prisma", async () => ({
  prisma: (await import("../mocks/prisma")).prismaMock,
}));
vi.mock("@/lib/abacatepay", () => ({ cancelSubscription: vi.fn() }));
vi.mock("@/lib/admin/audit", () => ({ writeAudit: vi.fn() }));
vi.mock("@/lib/admin/guard", async () => {
  const actual = await vi.importActual<typeof import("@/lib/admin/guard")>(
    "@/lib/admin/guard",
  );
  return { ...actual, requireAdmin: vi.fn() };
});

import {
  extendTrial,
  grantPaidPeriod,
  setUserAdmin,
  updateSubscription,
} from "@/app/(admin)/admin/_actions/management-actions";
import { cancelSubscription } from "@/lib/abacatepay";
import { writeAudit } from "@/lib/admin/audit";
import { AdminError, requireAdmin } from "@/lib/admin/guard";

const NOW = new Date("2026-10-22T12:00:00.000Z");
const day = (days: number) => new Date(NOW.getTime() + days * 86_400_000);
const admin = { id: "admin-1", email: "admin@x.com", name: "Admin" };

const userWith = (subscription: object | null, extra: object = {}) => ({
  email: "ana@x.com",
  createdAt: day(-100),
  trialStartedAt: null,
  role: "user",
  emailVerified: true,
  blockedAt: null,
  subscription,
  ...extra,
});
const sub = (extra: object = {}) => ({
  id: "s1",
  plan: "BASIC",
  status: null,
  currentPeriodEnd: null,
  bonusUntil: null,
  abacatepaySubscriptionId: null,
  ...extra,
});

beforeEach(() => {
  resetPrismaMock();
  vi.mocked(requireAdmin).mockReset().mockResolvedValue(admin);
  vi.mocked(writeAudit).mockReset();
  vi.mocked(cancelSubscription).mockReset();
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
});

describe.each([
  ["extendTrial", () => extendTrial({ userId: "u1", days: 15 })],
  ["grantPaidPeriod", () => grantPaidPeriod({ userId: "u1", plan: "PLUS", months: 1 })],
  ["updateSubscription", () => updateSubscription({ userId: "u1", plan: "PLUS", status: "active" })],
  ["setUserAdmin", () => setUserAdmin({ userId: "u1", admin: true })],
])("%s: controle de acesso", (_name, run) => {
  it("recusa quem não é admin e não toca no banco", async () => {
    vi.mocked(requireAdmin).mockRejectedValue(new AdminError("FORBIDDEN"));

    await expect(run()).resolves.toEqual({
      success: false,
      message: "Acesso restrito a administradores.",
    });
    expect(prismaMock.user.findUnique).not.toHaveBeenCalled();
    expect(prismaMock.user.update).not.toHaveBeenCalled();
    expect(prismaMock.subscription.upsert).not.toHaveBeenCalled();
    expect(writeAudit).not.toHaveBeenCalled();
  });
});

describe("extendTrial", () => {
  const newStart = () => prismaMock.user.update.mock.calls[0][0].data.trialStartedAt;

  it("soma os dias ao teste que ainda está correndo", async () => {
    // começou há 20 dias: faltam 10; com +15 passam a faltar 25
    prismaMock.user.findUnique.mockResolvedValue(
      userWith(null, { trialStartedAt: day(-20) }),
    );

    const result = await extendTrial({ userId: "u1", days: 15 });

    expect(result.success).toBe(true);
    expect(newStart()).toEqual(day(-5));
    expect(writeAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "EXTEND_TRIAL", targetId: "u1" }),
    );
  });

  it("teste vencido recomeça a contar de hoje", async () => {
    prismaMock.user.findUnique.mockResolvedValue(userWith(null));

    await extendTrial({ userId: "u1", days: 15 });

    // fim = hoje + 15, logo o início é hoje - 15
    expect(newStart()).toEqual(day(-15));
  });

  it("recusa assinante ativo", async () => {
    prismaMock.user.findUnique.mockResolvedValue(
      userWith(sub({ status: "active", abacatepaySubscriptionId: "subs_1" })),
    );

    const result = await extendTrial({ userId: "u1", days: 15 });

    expect(result.success).toBe(false);
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });

  it.each([0, 366, 1.5, "abc"])("recusa dias inválidos (%s)", async (days) => {
    const result = await extendTrial({ userId: "u1", days });
    expect(result.success).toBe(false);
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });
});

describe("grantPaidPeriod", () => {
  const upsert = () => prismaMock.subscription.upsert.mock.calls[0][0];

  it("ativa o plano com vencimento a partir de hoje", async () => {
    prismaMock.user.findUnique.mockResolvedValue(userWith(null));

    const result = await grantPaidPeriod({ userId: "u1", plan: "PROFESSIONAL", months: 3 });

    expect(result.success).toBe(true);
    expect(upsert().update).toEqual({
      status: "active",
      plan: "PROFESSIONAL",
      currentPeriodEnd: new Date("2027-01-22T12:00:00.000Z"),
      abacatepaySubscriptionId: null,
    });
  });

  it("soma ao período que ainda não venceu", async () => {
    prismaMock.user.findUnique.mockResolvedValue(
      userWith(sub({ status: "active", currentPeriodEnd: new Date("2026-11-10T12:00:00.000Z") })),
    );

    await grantPaidPeriod({ userId: "u1", plan: "PLUS", months: 1 });

    expect(upsert().update.currentPeriodEnd).toEqual(new Date("2026-12-10T12:00:00.000Z"));
  });

  it("recusa quem tem cobrança automática ativa", async () => {
    prismaMock.user.findUnique.mockResolvedValue(
      userWith(sub({ status: "active", abacatepaySubscriptionId: "subs_1" })),
    );

    const result = await grantPaidPeriod({ userId: "u1", plan: "PLUS", months: 1 });

    expect(result.success).toBe(false);
    expect(prismaMock.subscription.upsert).not.toHaveBeenCalled();
  });

  it.each([
    { plan: "OURO", months: 1 },
    { plan: "PLUS", months: 0 },
    { plan: "PLUS", months: 25 },
  ])("recusa dados inválidos (%o)", async (input) => {
    const result = await grantPaidPeriod({ userId: "u1", ...input });
    expect(result.success).toBe(false);
    expect(prismaMock.subscription.upsert).not.toHaveBeenCalled();
  });
});

describe("updateSubscription", () => {
  const upsert = () => prismaMock.subscription.upsert.mock.calls[0][0];

  it("troca o plano de quem paga pela AbacatePay sem mexer na cobrança", async () => {
    prismaMock.user.findUnique.mockResolvedValue(
      userWith(sub({ status: "active", abacatepaySubscriptionId: "subs_1" })),
    );

    const result = await updateSubscription({ userId: "u1", plan: "PLUS", status: "active" });

    expect(result.success).toBe(true);
    expect(result.message).toContain("AbacatePay");
    expect(upsert().update).toEqual({ plan: "PLUS", status: "active" });
    expect(cancelSubscription).not.toHaveBeenCalled();
  });

  it("ativação manual sai sem vencimento quando o período já passou", async () => {
    prismaMock.user.findUnique.mockResolvedValue(
      userWith(sub({ status: "canceled", currentPeriodEnd: day(-5), abacatepaySubscriptionId: "subs_old" })),
    );

    await updateSubscription({ userId: "u1", plan: "PROFESSIONAL", status: "active" });

    expect(upsert().update).toEqual({
      plan: "PROFESSIONAL",
      status: "active",
      currentPeriodEnd: null,
      abacatepaySubscriptionId: null,
    });
  });

  it("cancelar encerra a cobrança na AbacatePay antes", async () => {
    prismaMock.user.findUnique.mockResolvedValue(
      userWith(sub({ status: "active", abacatepaySubscriptionId: "subs_1" })),
    );

    await updateSubscription({ userId: "u1", plan: "BASIC", status: "canceled" });

    expect(cancelSubscription).toHaveBeenCalledWith("subs_1");
    expect(upsert().update).toEqual({ plan: "BASIC", status: "canceled" });
  });

  it("se a AbacatePay não cancelar, nada muda", async () => {
    prismaMock.user.findUnique.mockResolvedValue(
      userWith(sub({ status: "active", abacatepaySubscriptionId: "subs_1" })),
    );
    vi.mocked(cancelSubscription).mockRejectedValue(new Error("fora do ar"));

    const result = await updateSubscription({ userId: "u1", plan: "BASIC", status: "canceled" });

    expect(result.success).toBe(false);
    expect(prismaMock.subscription.upsert).not.toHaveBeenCalled();
  });

  it("não cria assinatura só para cancelar", async () => {
    prismaMock.user.findUnique.mockResolvedValue(userWith(null));

    const result = await updateSubscription({ userId: "u1", plan: "BASIC", status: "canceled" });

    expect(result.success).toBe(false);
    expect(prismaMock.subscription.upsert).not.toHaveBeenCalled();
  });
});

describe("setUserAdmin", () => {
  it("promove quem confirmou o e-mail", async () => {
    prismaMock.user.findUnique.mockResolvedValue(userWith(null));

    const result = await setUserAdmin({ userId: "u1", admin: true });

    expect(result.success).toBe(true);
    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { role: "admin" },
    });
    expect(writeAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "GRANT_ADMIN" }),
    );
  });

  it.each([{ emailVerified: false }, { blockedAt: NOW }])(
    "não promove conta sem e-mail confirmado ou bloqueada (%o)",
    async (extra) => {
      prismaMock.user.findUnique.mockResolvedValue(userWith(null, extra));

      const result = await setUserAdmin({ userId: "u1", admin: true });

      expect(result.success).toBe(false);
      expect(prismaMock.user.update).not.toHaveBeenCalled();
    },
  );

  it("remove o acesso de outro administrador", async () => {
    prismaMock.user.findUnique.mockResolvedValue(userWith(null, { role: "admin" }));

    await setUserAdmin({ userId: "u2", admin: false });

    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: { id: "u2" },
      data: { role: "user" },
    });
    expect(writeAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "REVOKE_ADMIN" }),
    );
  });

  it("ninguém remove o próprio acesso (assim sempre resta um administrador)", async () => {
    const result = await setUserAdmin({ userId: admin.id, admin: false });

    expect(result.success).toBe(false);
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });
});
