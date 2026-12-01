"use server";

import { revalidatePath } from "next/cache";
import { isValidSignature } from "@/lib/files";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { getSignatureEvidence } from "@/lib/signature-evidence";

export async function signBudget(budgetId: string, signatureBase64: string) {
  if (!isValidSignature(signatureBase64)) {
    return { success: false, error: "Assinatura inválida" };
  }
  const limit = await rateLimit(`sign:budget:${budgetId}`, {
    limit: 10,
    windowSeconds: 3600,
  });
  if (!limit.allowed) {
    return { success: false, error: "Muitas tentativas. Tente mais tarde." };
  }

  try {
    const evidence = await getSignatureEvidence();
    // Só assina orçamento pendente e ainda não assinado (o link é público)
    const signed = await prisma.budget.updateMany({
      where: { id: budgetId, signedAt: null, status: "pending" },
      data: {
        signature: signatureBase64,
        signedAt: new Date(),
        ...evidence,
        status: "aproved",
      },
    });
    if (signed.count === 0) {
      return {
        success: false,
        error: "Este orçamento não pode mais ser assinado",
      };
    }

    const budget = await prisma.budget.findUniqueOrThrow({
      where: { id: budgetId },
      include: {
        customer: true,
        vehicle: true,
        organization: true,
      },
    });

    if (budget.organizationId) {
      await prisma.notification.create({
        data: {
          id: crypto.randomUUID(),
          type: "BUDGET_SIGNED",
          title: "Orçamento Assinado!",
          message: `${budget.customer?.name || "Cliente"} assinou o orçamento de ${budget.totalAmount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} para ${budget.vehicle?.marca} ${budget.vehicle?.model}.`,
          organizationId: budget.organizationId,
          budgetId: budget.id,
          customerId: budget.customerId,
        },
      });
    }

    revalidatePath(`/budget/sign/${budgetId}`);
    revalidatePath("/dashboard/notifications");
    revalidatePath("/dashboard/budget");
    return { success: true };
  } catch (error) {
    console.error("Erro ao assinar orçamento:", error);
    return { success: false, error: "Falha ao processar assinatura" };
  }
}
