import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { company } from "@/config/company";

const SRC = fileURLToPath(new URL("../../src", import.meta.url));

// O endereço antigo e os vídeos só mudam na etapa 2.
const ALLOWED = /autosystem\.nulldev\.com\.br|autosystem-demo/g;
const OLD_NAME = /auto\s?system|Auto<span/i;

describe("marca", () => {
  it("usa Ofkar como marca", () => {
    expect(company.brand).toBe("Ofkar");
  });

  it("não deixa o nome antigo no código", () => {
    const offenders = readdirSync(SRC, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file) && !file.startsWith("generated"))
      .filter((file) =>
        OLD_NAME.test(
          readFileSync(join(SRC, file), "utf8").replace(ALLOWED, ""),
        ),
      );

    expect(offenders).toEqual([]);
  });
});
