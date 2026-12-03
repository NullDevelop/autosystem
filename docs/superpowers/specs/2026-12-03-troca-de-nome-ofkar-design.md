# Troca de nome: AutoSystem para Ofkar

Data: 2026-12-03

## Intenção
"AutoSystem" é genérico e o domínio autosystem.com.br pertence a outra empresa. O produto passa a se chamar **Ofkar** ("of" de oficina, "kar" de carro). Público: só oficinas de carro.

## Metas, não-metas, anti-metas
- Meta: nenhuma tela, PDF, e-mail ou mensagem mostrar "AutoSystem".
- Não-meta nesta etapa: trocar domínio, renomear pasta, repositório ou pacote.
- Anti-meta: quebrar login ou links de assinatura já enviados a clientes.

## Abordagens consideradas
- **A) Duas etapas (ESCOLHIDA).** Nome e logo agora, domínio depois. Pode haver retrabalho se o INPI barrar o nome, mas pequeno com o nome centralizado.
- B) Tudo de uma vez: uma virada só, mas nada começa antes de domínio e e-mail estarem prontos.

## Etapa 1: nome e logo (código)

### Nome em um só lugar
`company.brand` em `src/config/company.ts` passa a ser "Ofkar". Os textos escritos à mão passam a usar esse valor.

| Onde | Arquivos |
|---|---|
| Marca no topo (Of + **kar** em destaque), em um componente único | `(auth)/layout.tsx`, `app-sidebar.tsx`, `auth-screen.tsx`, `(public)/page.tsx` |
| Títulos das páginas e instalação no celular | `app/layout.tsx`, `(public)/layout.tsx`, `manifest.ts`, `terms`, `privacy`, `data-deletion`, `pwa-install-prompt.tsx` |
| Textos | boas-vindas (`create-organization-form.tsx`), seção de demonstração em `(public)/page.tsx` |
| O que o cliente da oficina recebe | `PDFHeader.tsx`, `PDFFooter.tsx`, mensagem de WhatsApp em `service-order-list.tsx`, páginas de assinatura |
| E-mails | `lib/email/templates.ts` e o remetente padrão em `lib/email/index.ts` |
| Outros | nome do arquivo de exportação de dados, `prisma/seed-demo.ts`, `README.md`, título do `AGENTS.md` |
| Testes | textos esperados em `tests/email/` |

Em `terms` e `privacy`, atualizar também `legalUpdatedAt`.

### Logo
O atual forma as letras "A" e "S", então é substituído:
- Símbolo: **porca sextavada** com furo redondo, fazendo as vezes do "O", na cor principal, ao lado da palavra Ofkar com "kar" em destaque (escolhida entre anel, conta-giros e porca).
- Trocar `components/ui/logo.tsx`, `public/images/logo.png` (PDFs e ícone do app) e `public/images/logo-f1.svg` (ícone da aba).

## Continua igual na etapa 1
- Endereço `autosystem.nulldev.com.br` (em `lib/auth.ts` e nos testes que o usam).
- E-mail de contato `contato@nulldev.com.br`.
- Documentos antigos em `docs/`, `package.json` e nome da pasta.
- Vídeos de demonstração e nomes dos arquivos. Eles seguem no ar até serem regravados (decisão minha, conferir).

## Fica com o dono
1. Pesquisar "Ofkar" no INPI.
2. Registrar `ofkar.com.br` e `ofkar.com`.
3. Trocar o nome em `EMAIL_FROM` na hospedagem (se definido, ele vale sobre o padrão do código).
4. Trocar o nome no painel do AbacatePay e no cadastro do WhatsApp/Meta, se mostrarem "AutoSystem".
5. Regravar os vídeos.

## Etapa 2: domínio (depois)
Apontar o domínio novo, aceitar os dois endereços no login, atualizar `NEXT_PUBLIC_APP_URL`, `BETTER_AUTH_URL`, remetente de e-mail e webhooks, e redirecionar o endereço antigo preservando o caminho (links de assinatura).

## Como conferir
- Busca por "AutoSystem" no código só encontra o que está em "Continua igual".
- Testes, checagem de tipos e build passam.
- Conferência no navegador: página inicial, login, painel, página de assinatura, em celular e computador, e um PDF gerado.

## Fica a cargo de quem executar
Ajuste fino da porca, cores seguindo o tema atual e como gerar o PNG.
