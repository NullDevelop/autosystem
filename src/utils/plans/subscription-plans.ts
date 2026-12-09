import { company } from "@/config/company";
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
      serviceOrders: 200,
      budgets: 200,
    },
    price: {
      monthly: 79.99,
      yearly: 799.9, // ~10 meses (desconto de 2 meses)
    },
    features: [
      "Até 200 ordens de serviço por mês",
      "Até 200 orçamentos por mês",
      "Gerenciamento de clientes e veículos",
      "Suporte por e-mail e WhatsApp",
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
];

/**
 * Plano Rede (antigo Professional): não tem checkout nem preço público, a
 * contratação é por contato direto. O slug continua PROFESSIONAL porque é o
 * valor do enum Plan no banco.
 */
export const networkPlan = {
  name: "Rede",
  slug: "PROFESSIONAL" as PlanSlug,
  priceLabel: "Sob consulta",
  features: [
    "Tudo do plano Plus",
    "Para redes com mais de uma unidade",
    "Condições e implantação combinadas direto com a gente",
  ],
  contactHref: `https://wa.me/${company.whatsapp.e164}?text=${encodeURIComponent("Olá! Quero saber mais sobre o plano Rede do Ofkar.")}`,
};
