import { addDays, differenceInDays, isAfter } from "date-fns";
import { prisma } from "@/lib/prisma";
import { getTrialStart, isPaidActive } from "./access";
import { TRIAL_DAYS } from "./trial-limits";

export async function checkSubscription(userId: string) {
  const user = await prisma.user.findFirst({
    where: {
      id: userId,
    },
    include: {
      subscription: true,
    },
  });

  if (!user) {
    return {
      subscriptionStatus: "NONE",
      message: "Nenhuma assinatura encontrada",
      planId: "",
    };
  }

  if (user.subscription && isPaidActive(user.subscription)) {
    return {
      subscriptionStatus: "ACTIVE",
      message: "Você já tem uma assinatura ativa",
      planId: user.subscription.plan,
    };
  }

  const trialEndDate = addDays(getTrialStart(user), TRIAL_DAYS);

  if (isAfter(new Date(), trialEndDate)) {
    return {
      subscriptionStatus: "EXPIRED",
      message: "Seu período de trial está expirado",
      planId: "TRIAL",
    };
  }

  const daysRemaining = differenceInDays(trialEndDate, new Date());

  return {
    subscriptionStatus: "TRIAL",
    message: `Você tem ${daysRemaining} dias de teste grátis!`,
    planId: "TRIAL",
  };
}
