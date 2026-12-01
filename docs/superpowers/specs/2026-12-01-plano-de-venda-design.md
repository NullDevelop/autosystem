# Plano de venda do AutoSystem (renda extra paralela)

Data: 2026-12-01

## Intenção
O AutoSystem já é um SaaS completo para oficina mecânica (clientes, veículos, estoque, orçamentos, OS com assinatura digital, financeiro, relatórios, trial, cobrança AbacatePay, indicação, painel admin). O problema não é produto, é distribuição: hoje só o sogro do dono (mecânico) usa. Objetivo: **renda extra paralela**, com poucas horas por semana (3 a 5h).

## Metas, não-metas, anti-metas
- Meta (90 dias): 5 oficinas pagando, 3 depoimentos reais, 1 número de impacto ("orçamento em X minutos").
- Meta (6 meses): 15 a 20 oficinas pagando (aprox. R$ 1.800 a R$ 2.400/mês no Plus).
- Não-meta: tráfego pago, equipe de vendas, atendimento 24h.
- Anti-meta: virar um segundo emprego de suporte. Se o suporte passar de ~2h/semana, parar de captar e estabilizar.

## Abordagens consideradas
- **A) Rede do sogro, venda pessoa a pessoa (ESCOLHIDA).** Custo zero, confiança alta, feedback real.
- B) Tráfego pago: adiado, sem prova social a conversão tende a ser baixa.
- C) Parcerias (autopeças, distribuidoras, contadores): entra na fase 3, com prova na mão, usando o sistema de indicação já existente.

## Plano em fases

### Fase 0: preparar o terreno (semana 1)
1. Entrevistar o sogro (30 min): o que ele mais usa, o que economiza de tempo, o que o irrita. Anotar frases dele textualmente.
2. Medir 1 número de impacto real (ex.: tempo para fazer um orçamento antes e depois; orçamentos assinados pelo celular).
3. Pedir ao sogro uma lista de 10 a 15 oficinas/mecânicos conhecidos, com nome e WhatsApp, e se ele topa apresentar.
4. Gravar um vídeo curto (60 a 90s) da tela mostrando: criar orçamento, mandar por WhatsApp, cliente assinando no celular.

### Fase 1: oferta piloto (semana 2)
- Piloto para os 5 primeiros: **30 dias grátis com ajuda na configuração** (você cadastra clientes e produtos de planilha/caderno para eles). Depois, desconto vitalício no Plus como "oficina fundadora".
- Em troca: feedback quinzenal de 10 min e permissão de usar o depoimento.
- Roteiro de demo (15 min, presencial ou videochamada): problema (orçamento no caderno/WhatsApp, cliente que some) → demo do orçamento com assinatura → financeiro/relatório → "quer testar com seus clientes reais?".

### Fase 2: abordagem (semanas 2 a 6)
- 2 a 3 abordagens por semana, via sogro (apresentação) + WhatsApp seu.
- Mensagem base (ajustar ao tom do sogro): "Oi, [nome], o [sogro] usa um sistema que eu fiz para fazer orçamento e OS pelo celular, com o cliente assinando na hora. Posso te mostrar em 15 min? Sem compromisso, eu configuro tudo para você testar."
- Registrar cada contato numa planilha: nome, data, estágio (contatado / demo / piloto / pagante / perdido), motivo da perda.
- Fechar: ao fim do piloto, enviar link do plano anual (2 meses grátis) como opção.

### Fase 3: escalar com prova (a partir do dia 60)
- Landing page com depoimentos, vídeo e o número de impacto.
- Pedir indicação a cada cliente satisfeito (meses grátis já existem no sistema).
- Abordar 2 a 3 autopeças/distribuidores parceiros para indicar.
- Só considerar tráfego pago com 5+ clientes e taxa de conversão conhecida.

## Ajustes no produto que ajudam a vender (a decidir depois)
1. **Trial muito curto para um piloto:** hoje são 14 dias e 5 orçamentos/5 OS (`src/utils/permissions/trial-limits.ts`). Uma oficina pode esgotar o limite antes de ver valor. Opção: liberar trial estendido por convite/cupom para pilotos.
2. **Plano Professional promete o que um dev solo pode não sustentar:** API de integração, gerente de conta dedicado e suporte por telefone (`src/utils/plans/subscription-plans.ts`). Revisar a promessa ou limitar a poucos clientes.
3. Importação rápida de clientes/produtos (planilha) para encurtar a configuração dos pilotos.
4. Link de demonstração/conta demo para mostrar sem expor dados reais.

## Riscos
- Dependência do sogro como porta de entrada: se ele não tiver rede, trocar para parcerias (C) mais cedo.
- Suporte virar gargalo: definir canal único (WhatsApp) e horário.
- Cobrança/inadimplência: confirmar o fluxo AbacatePay com um piloto real antes de abrir para muitos.

## Fica a cargo de quem executar
Texto exato das mensagens, preço final do piloto, calendário semanal e qual ajuste de produto (item acima) priorizar.
