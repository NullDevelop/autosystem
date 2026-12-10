"use server";

import { addDays, addMonths, isAfter, subDays } from "date-fns";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { cancelSubscription } from "@/lib/abacatepay";
import { writeAudit } from "@/lib/admin/audit";
import { AdminError, requireAdmin } from "@/lib/admin/guard";
import { prisma } from "@/lib/prisma";
import { getTrialStart, isPaidActive } from "@/utils/permissions/access";
import { TRIAL_DAYS } from "@/utils/permissions/trial-limits";

// Gestão de plano, teste e administradores. Como nas demais ações do painel,
// o papel é conferido no banco a cada chamada.

type Result = { success: boolean; message: string };

const refuse = (message: string): Result => ({ success: false, message });

function failure(error: unknown, fallback: string): Result {
  if (error instanceof AdminError) return refuse(error.message);
  console.error(fallback, error);
  return refuse(fallback);
}

function done(message: string): Result {
  revalidatePath("/admin", "layout");
  return { success: true, message };
}

function findUser(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      role: true,
      emailVerified: true,
      blockedAt: true,
      createdAt: true,
      trialStartedAt: true,
      subscription: true,
    },
  });
}

const userId = z.string().min(1);
const plan = z.enum(["BASIC", "PLUS", "PROFESSIONAL"]);

const trialSchema = z.object({
  userId,
  days: z.coerce.number().int().min(1).max(365),
});

/** Soma dias ao teste; se já venceu, os dias contam a partir de hoje. */
export async function extendTrial(input: unknown): Promise<Result> {
  try {
    const admin = await requireAdmin();
    const parsed = trialSchema.safeParse(input);
    if (!parsed.success) return refuse("Informe de 1 a 365 dias.");
    const { userId, days } = parsed.data;

    const user = await findUser(userId);
    if (!user) return refuse("Usuário não encontrado.");
    if (isPaidActive(user.subscription)) {
      return refuse("Este usuário já é assinante, o teste não se aplica.");
    }

    const now = new Date();
    const currentEnd = addDays(getTrialStart(user), TRIAL_DAYS);
    const end = addDays(isAfter(currentEnd, now) ? currentEnd : now, days);

    // o fim do teste é sempre início + TRIAL_DAYS, então movemos o início
    await prisma.user.update({
      where: { id: userId },
      data: { trialStartedAt: subDays(end, TRIAL_DAYS) },
    });

    await writeAudit({
      adminId: admin.id,
      action: "EXTEND_TRIAL",
      targetType: "user",
      targetId: userId,
      details: { days, trialEndsAt: end.toISOString() },
    });

    return done(`Teste de ${user.email} estendido em ${days} dia(s).`);
  } catch (error) {
    return failure(error, "Não foi possível estender o teste.");
  }
}

const periodSchema = z.object({
  userId,
  plan,
  months: z.coerce.number().int().min(1).max(24),
});

/** Libera meses de um plano sem cobrança (cortesia ou pagamento por fora). */
export async function grantPaidPeriod(input: unknown): Promise<Result> {
  try {
    const admin = await requireAdmin();
    const parsed = periodSchema.safeParse(input);
    if (!parsed.success) return refuse("Escolha o plano e de 1 a 24 meses.");
    const { userId, plan, months } = parsed.data;

    const user = await findUser(userId);
    if (!user) return refuse("Usuário não encontrado.");

    const current = user.subscription;
    if (current?.status === "active" && current.abacatepaySubscriptionId) {
      return refuse(
        "Há cobrança automática ativa. Cancele a assinatura antes de liberar meses.",
      );
    }

    const now = new Date();
    const base =
      current?.currentPeriodEnd && current.currentPeriodEnd > now
        ? current.currentPeriodEnd
        : now;
    const data = {
      status: "active",
      plan,
      currentPeriodEnd: addMonths(base, months),
      abacatepaySubscriptionId: null,
    };

    await prisma.subscription.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });

    await writeAudit({
      adminId: admin.id,
      action: "GRANT_PAID_PERIOD",
      targetType: "user",
      targetId: userId,
      details: {
        plan,
        months,
        currentPeriodEnd: data.currentPeriodEnd.toISOString(),
      },
    });

    return done(`${months} mês(es) liberados para ${user.email}.`);
  } catch (error) {
    return failure(error, "Não foi possível liberar o período.");
  }
}

const subscriptionSchema = z.object({
  userId,
  plan,
  status: z.enum(["active", "canceled"]),
});

/** Troca plano e situação da assinatura. */
export async function updateSubscription(input: unknown): Promise<Result> {
  try {
    const admin = await requireAdmin();
    const parsed = subscriptionSchema.safeParse(input);
    if (!parsed.success) return refuse("Dados inválidos.");
    const { userId, plan, status } = parsed.data;

    const user = await findUser(userId);
    if (!user) return refuse("Usuário não encontrado.");

    const current = user.subscription;
    const billed =
      current?.status === "active" && current.abacatepaySubscriptionId;
    let data: {
      plan: typeof plan;
      status: typeof status;
      currentPeriodEnd?: null;
      abacatepaySubscriptionId?: null;
    } = { plan, status };

    if (status === "canceled") {
      if (current?.status !== "active") {
        return refuse("Este usuário não tem assinatura ativa.");
      }
      // se a AbacatePay não confirmar, nada muda (evita cobrar sem acesso)
      if (current.abacatepaySubscriptionId) {
        try {
          await cancelSubscription(current.abacatepaySubscriptionId);
        } catch (error) {
          console.error("Falha ao cancelar na AbacatePay:", error);
          return refuse(
            "A AbacatePay não confirmou o cancelamento. Tente de novo.",
          );
        }
      }
    } else if (!billed) {
      // ativação manual: solta a cobrança antiga e um vencimento já passado
      data = { ...data, abacatepaySubscriptionId: null };
      const end = current?.currentPeriodEnd;
      if (!end || end <= new Date()) data.currentPeriodEnd = null;
    }

    await prisma.subscription.upsert({
      where: { userId },
      create: { userId, plan, status },
      update: data,
    });

    await writeAudit({
      adminId: admin.id,
      action: "UPDATE_SUBSCRIPTION",
      targetType: "user",
      targetId: userId,
      details: { plan, status, previousPlan: current?.plan ?? null },
    });

    return done(
      billed && status === "active"
        ? "Plano trocado aqui. A AbacatePay continua cobrando o valor antigo."
        : `Assinatura de ${user.email} atualizada.`,
    );
  } catch (error) {
    return failure(error, "Não foi possível atualizar a assinatura.");
  }
}

const roleSchema = z.object({ userId, admin: z.boolean() });

/** Promove ou remove um administrador. */
export async function setUserAdmin(input: unknown): Promise<Result> {
  try {
    const admin = await requireAdmin();
    const parsed = roleSchema.safeParse(input);
    if (!parsed.success) return refuse("Dados inválidos.");
    const { userId, admin: promote } = parsed.data;

    // quem está agindo é admin, então nunca fica o painel sem nenhum
    if (userId === admin.id) {
      return refuse("Você não pode alterar o seu próprio acesso.");
    }

    const user = await findUser(userId);
    if (!user) return refuse("Usuário não encontrado.");
    if (promote && (!user.emailVerified || user.blockedAt)) {
      return refuse(
        "Só contas desbloqueadas e com e-mail confirmado podem virar administrador.",
      );
    }

    await prisma.user.update({
      where: { id: userId },
      data: { role: promote ? "admin" : "user" },
    });

    await writeAudit({
      adminId: admin.id,
      action: promote ? "GRANT_ADMIN" : "REVOKE_ADMIN",
      targetType: "user",
      targetId: userId,
      details: { email: user.email },
    });

    return done(
      promote
        ? `${user.email} agora é administrador.`
        : `${user.email} não é mais administrador.`,
    );
  } catch (error) {
    return failure(error, "Não foi possível alterar o acesso.");
  }
}
