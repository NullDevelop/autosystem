import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";

const root = new URL("../../", import.meta.url);

// A CDN da Hostinger guarda o HTML pelo tempo do Cache-Control. Sem prazo, o
// Next manda um ano e o site continua mostrando a versão antiga após publicar.
describe("cache da página inicial", () => {
  it("a CDN pode guardar a página por no máximo 5 minutos", () => {
    const page = readFileSync(new URL("src/app/(public)/page.tsx", root), "utf8");

    expect(page).toMatch(/^export const revalidate = 300;/m);
    // expireTime igual ao revalidate: sem janela de stale-while-revalidate.
    expect(nextConfig.expireTime).toBe(300);
  });
});
