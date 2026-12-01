import type { PlanSlug } from "./types";

export const subscriptionPlans: Array<{
  name: string;
  slug: PlanSlug;
  quotas: {
    serviceOrders: number | null;
    budgets?: number | null;
  };
  price: {
    monthly: number;
    yearly: number;
  };
  oldPrice?: {
    monthly: number;
    yearly: number;
  };
  features: string[];
}> = [
  {
    name: "Basic",
    slug: "BASIC" as PlanSlug,
    quotas: {
      serviceOrders: 20,
      budgets: 20,
    },
    price: {
      monthly: 79.99,
      yearly: 799.9, // ~10 meses (desconto de 2 meses)
    },
    features: [
      "Até 20 ordens de serviço por mês",
      "Até 20 orçamentos por mês",
      "Gerenciamento de clientes e veículos",
      "Suporte por e-mail",
    ],
  },
  {
    name: "Plus",
    slug: "PLUS" as PlanSlug,
    quotas: {
      serviceOrders: null,
    },
    oldPrice: {
      monthly: 139.99,
      yearly: 1399.9,
    },
    price: {
      monthly: 119.99,
      yearly: 1199.9, // ~10 meses (desconto de 2 meses)
    },
    features: [
      "Ordens de serviço ilimitadas",
      "Gerenciamento de clientes e veículos",
      "Relatórios avançados",
      "Suporte prioritário por e-mail",
    ],
  },
  // O plano Professional (API, gerente dedicado, suporte por telefone) foi
  // retirado da oferta por enquanto. O enum PROFESSIONAL continua no banco.
];
