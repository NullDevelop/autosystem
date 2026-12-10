"use client";

import { CalendarPlus, Save, ShieldCheck, ShieldOff, TimerReset } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Plan } from "@/generated/prisma/client";
import { PLANS } from "@/utils/plans";
import {
  extendTrial,
  grantPaidPeriod,
  setUserAdmin,
  updateSubscription,
} from "../_actions/management-actions";
import { SELECT_CLASS } from "./select-class";

export interface ManagementActionsProps {
  userId: string;
  email: string;
  plan: Plan;
  /** assinatura valendo (paga ou liberada pelo painel) */
  paid: boolean;
  /** cobrança automática ativa na AbacatePay */
  billed: boolean;
  isAdmin: boolean;
  isSelf: boolean;
}

const PLAN_VALUES: Plan[] = ["BASIC", "PLUS", "PROFESSIONAL"];

export function ManagementActions({
  userId,
  email,
  plan: currentPlan,
  paid,
  billed,
  isAdmin,
  isSelf,
}: ManagementActionsProps) {
  const [plan, setPlan] = useState<Plan>(currentPlan);
  const [status, setStatus] = useState(paid ? "active" : "");
  const [days, setDays] = useState("15");
  const [months, setMonths] = useState("1");
  const [isPending, startTransition] = useTransition();

  function run(
    action: () => Promise<{ success: boolean; message: string }>,
    question: string,
  ) {
    if (!window.confirm(question)) return;
    startTransition(async () => {
      const result = await action();
      if (result.success) toast.success(result.message);
      else toast.error(result.message);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="space-y-2" disabled={isPending}>
        <legend className="text-sm font-medium">Plano e situação</legend>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Plano"
            value={plan}
            onChange={(e) => setPlan(e.target.value as Plan)}
            className={SELECT_CLASS}
          >
            {PLAN_VALUES.map((value) => (
              <option key={value} value={value}>
                {PLANS[value].name}
              </option>
            ))}
          </select>
          <select
            aria-label="Situação"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className={SELECT_CLASS}
          >
            <option value="" disabled>
              Sem assinatura
            </option>
            <option value="active">Ativa</option>
            <option value="canceled">Cancelada</option>
          </select>
          <Button
            size="sm"
            variant="outline"
            disabled={!status}
            onClick={() =>
              run(
                () => updateSubscription({ userId, plan, status }),
                `Salvar ${PLANS[plan].name} (${status === "active" ? "ativa" : "cancelada"}) para ${email}?`,
              )
            }
          >
            <Save aria-hidden /> Salvar
          </Button>
        </div>
      </fieldset>

      {!paid && (
        <fieldset className="space-y-2" disabled={isPending}>
          <legend className="text-sm font-medium">Estender teste</legend>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Dias de teste"
              value={days}
              onChange={(e) => setDays(e.target.value)}
              className={SELECT_CLASS}
            >
              {["7", "15", "30", "60"].map((value) => (
                <option key={value} value={value}>
                  +{value} dias
                </option>
              ))}
            </select>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                run(
                  () => extendTrial({ userId, days }),
                  `Estender o teste de ${email} em ${days} dias?`,
                )
              }
            >
              <TimerReset aria-hidden /> Estender
            </Button>
          </div>
        </fieldset>
      )}

      <fieldset className="space-y-2" disabled={isPending || billed}>
        <legend className="text-sm font-medium">Liberar meses pagos</legend>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Meses"
            value={months}
            onChange={(e) => setMonths(e.target.value)}
            className={SELECT_CLASS}
          >
            {["1", "3", "6", "12"].map((value) => (
              <option key={value} value={value}>
                {value} {value === "1" ? "mês" : "meses"}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              run(
                () => grantPaidPeriod({ userId, plan, months }),
                `Liberar ${months} mês(es) do plano ${PLANS[plan].name} para ${email}, sem cobrança?`,
              )
            }
          >
            <CalendarPlus aria-hidden /> Liberar
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          {billed
            ? "Há cobrança automática ativa: cancele a assinatura antes."
            : "Usa o plano escolhido acima e não gera cobrança."}
        </p>
      </fieldset>

      {!isSelf && (
        <div>
          <Button
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={() =>
              run(
                () => setUserAdmin({ userId, admin: !isAdmin }),
                isAdmin
                  ? `Remover o acesso de administrador de ${email}?`
                  : `Tornar ${email} administrador? A conta passa a ver e alterar todas as oficinas.`,
              )
            }
          >
            {isAdmin ? <ShieldOff aria-hidden /> : <ShieldCheck aria-hidden />}
            {isAdmin ? "Remover administrador" : "Tornar administrador"}
          </Button>
        </div>
      )}
    </div>
  );
}
