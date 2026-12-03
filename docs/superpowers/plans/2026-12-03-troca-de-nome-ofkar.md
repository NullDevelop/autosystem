# Troca de nome para Ofkar: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O produto passa a se apresentar como Ofkar, com logo novo, sem mudar de endereço.

**Architecture:** `company.brand` é a única fonte do nome. A marca visual vira um componente `Wordmark`. Um teste varre o código para impedir que "AutoSystem" volte.

**Tech Stack:** Next 16, React 19, Tailwind v4, @react-pdf/renderer, Vitest, Biome, sharp (só para gerar o PNG).

**Spec:** `docs/superpowers/specs/2026-12-03-troca-de-nome-ofkar-design.md`

## Global Constraints
- Nome escrito exatamente `Ofkar`; destaque na cor principal em `kar`.
- Não mudar: `autosystem.nulldev.com.br`, `contato@nulldev.com.br`, `package.json`, nome da pasta, documentos antigos em `docs/`, vídeos e seus nomes de arquivo.
- Regras do `AGENTS.md`: nada abaixo de 12px, sem `font-black italic uppercase`.
- Sem commit sem pedido do dono. Não tocar nos arquivos de orçamento e clientes que já estão modificados.

## Review Focus
- Cabeçalho em tela de 360px: marca nova não empurra nem corta os botões.
- Ícone novo precisa aparecer tanto no PDF (fundo branco) quanto na aba e na tela inicial do celular (fundo escuro).
- Oficina sem nome ou sem logo no PDF: mostra `OFKAR` e o ícone novo.
- `EMAIL_FROM` definido na hospedagem continua valendo sobre o padrão (já coberto em `tests/email/send-email.test.ts`).
- App já instalado no celular pode manter nome e ícone antigos até reinstalar: avisar o dono, não há código a fazer.

---

### Task 1: Nome em um só lugar

**Files:**
- Create: `tests/config/brand.test.ts`
- Modify: `src/config/company.ts` (`brand`, `legalUpdatedAt: "3 de dezembro de 2026"`)
- Modify: `src/app/layout.tsx`, `src/app/(public)/layout.tsx`, `src/app/manifest.ts`, `src/app/(public)/{terms,privacy,data-deletion}/page.tsx`, `src/app/(public)/page.tsx` (seção de demonstração), `src/components/pwa-install-prompt.tsx`, `src/app/(auth)/dashboard/_components/create-organization-form.tsx`
- Modify: `src/components/pdf/PDFHeader.tsx` (fallback `company.brand.toUpperCase()`), `src/components/pdf/PDFFooter.tsx` (`AUTENTICIDADE DIGITAL OFKAR`), `src/app/(auth)/dashboard/service/_components/service-order-list.tsx`, `src/app/(public)/{budget,service}/sign/[id]/page.tsx`
- Modify: `src/lib/email/index.ts` (padrão `Ofkar <onboarding@resend.dev>`), `src/lib/email/templates.ts`, `src/app/api/account/export/route.ts` (`meus-dados-ofkar-…`)
- Modify: `prisma/seed-demo.ts` (descrição `Assinatura Ofkar - Plus`; manter o e-mail `demo@autosystem.dev`, que é a conta existente), `README.md`, título e menções no `AGENTS.md`
- Test: `tests/email/send-email.test.ts`, `tests/email/templates.test.ts`

**Interfaces:**
- Produces: `company.brand === "Ofkar"`, importado de `@/config/company`.

- [ ] **Step 1: Escrever o teste** em `tests/config/brand.test.ts`:
  - `usa Ofkar como marca`: `expect(company.brand).toBe("Ofkar")`.
  - `não deixa o nome antigo no código`: ler todos os `.ts`/`.tsx` de `src/`, remover as ocorrências de `autosystem.nulldev.com.br` e `autosystem-demo`, e `expect(arquivosComNomeAntigo).toEqual([])` com a regex `/auto\s?system|Auto<span/i`.
- [ ] **Step 2: Atualizar os textos esperados** nos testes de e-mail de `AutoSystem` para `Ofkar` (o endereço de e-mail e as URLs ficam).
- [ ] **Step 3: Rodar** `npx vitest run tests/config tests/email`. Esperado: FAIL.
- [ ] **Step 4: Fazer as trocas**, usando `company.brand` em vez de texto fixo.
- [ ] **Step 5: Rodar de novo.** Esperado: PASS, exceto o teste de varredura, que ainda acusa os quatro arquivos da Task 2.

### Task 2: Logo e marca

**Files:**
- Create: `src/components/app/wordmark.tsx`
- Modify: `src/components/ui/logo.tsx`
- Modify: `src/app/(auth)/layout.tsx`, `src/app/(auth)/dashboard/_components/app-sidebar.tsx`, `src/app/(public)/_components/auth-screen.tsx`, `src/app/(public)/page.tsx`
- Replace: `public/images/logo.png`, `public/images/logo-f1.svg`

**Interfaces:**
- Consumes: `company.brand`.
- Produces: `Wordmark({ accentClassName }: { accentClassName?: string })`, que renderiza `Of` seguido de um `span` com `kar` (partes tiradas de `company.brand`); `accentClassName` padrão `text-primary`. O contêiner e a tipografia continuam em quem usa.
- `Logo({ className })` mantém a assinatura.

- [ ] **Step 1: Criar `Wordmark`** e usá-lo nos quatro lugares com `Auto<span>System</span>`. Em `auth-screen.tsx`, o painel escuro mantém a cor `text-[oklch(0.78_0.17_152)]`.
- [ ] **Step 2: Redesenhar `Logo`:** porca sextavada, `viewBox="0 0 100 100"`, `fill-primary`, sem o brilho neon atual. Um único `path` com `fillRule="evenodd"`: `M50 3 L91 26.5 V73.5 L50 97 L9 73.5 V26.5 Z M50 28 a22 22 0 1 0 0.01 0 Z`.
- [ ] **Step 3: Gerar os ícones:** `logo-f1.svg` com a mesma porca sobre quadrado arredondado `#09090b`, cor igual ao `--primary` do tema claro em `src/styles/globals.css`; `logo.png` 512×512 convertido desse SVG com `sharp`.
- [ ] **Step 4: Rodar** `npx vitest run tests/config`. Esperado: PASS.

### Task 3: Conferência

- [ ] `npm test`: tudo passa.
- [ ] `npx tsc --noEmit`: sem erros novos.
- [ ] `npx biome check` nos arquivos alterados: sem erros novos.
- [ ] `npm run build`: conclui.
- [ ] No navegador, em 360px e desktop: página inicial, login, painel e uma página de assinatura; abrir um PDF. O que não puder ser aberto sem login ou dados fica relatado como não conferido.
