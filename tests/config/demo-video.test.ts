import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const root = new URL("../../", import.meta.url);

describe("vídeo de demonstração", () => {
  it("a página inicial aponta para os vídeos e capas do Ofkar, e eles existem", () => {
    const page = readFileSync(new URL("src/app/(public)/page.tsx", root), "utf8");
    const files = page.match(/\/videos\/[\w-]+\.(mp4|jpg)/g) ?? [];

    expect([...files].sort()).toEqual([
      "/videos/ofkar-demo-mobile-poster.jpg",
      "/videos/ofkar-demo-mobile.mp4",
      "/videos/ofkar-demo-poster.jpg",
      "/videos/ofkar-demo.mp4",
    ]);
    for (const file of files) {
      expect(existsSync(new URL(`public${file}`, root))).toBe(true);
    }
  });
});
