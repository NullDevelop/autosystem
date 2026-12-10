import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock, resetPrismaMock } from "../mocks/prisma";

vi.mock("@/lib/prisma", async () => ({
  prisma: (await import("../mocks/prisma")).prismaMock,
}));
vi.mock("@/lib/getSession", () => ({ getSession: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT ${url}`);
  }),
  notFound: vi.fn(),
  useSearchParams: vi.fn(),
}));

import DashboardPage from "@/app/(auth)/dashboard/page";
import { getSession } from "@/lib/getSession";

const open = (searchParams: { createOrg?: string } = {}) =>
  DashboardPage({ searchParams: Promise.resolve(searchParams) });

const asRole = (role: string) =>
  prismaMock.user.findUnique.mockResolvedValue({
    id: "user-1",
    email: "ana@example.com",
    name: "Ana",
    role,
    blockedAt: null,
  });

beforeEach(() => {
  resetPrismaMock();
  vi.mocked(getSession).mockResolvedValue({
    user: { id: "user-1", name: "Ana" },
    session: { activeOrganizationId: null },
  } as never);
  prismaMock.member.findFirst.mockResolvedValue(null);
});

describe("onboarding no /dashboard", () => {
  it("admin sem oficina vai direto para o painel", async () => {
    asRole("admin");
    await expect(open()).rejects.toThrow("REDIRECT /admin");
  });

  it("admin consegue abrir o cadastro de oficina com ?createOrg=true", async () => {
    asRole("admin");
    await expect(open({ createOrg: "true" })).resolves.toBeDefined();
  });

  it("admin com oficina continua no dashboard", async () => {
    asRole("admin");
    prismaMock.member.findFirst.mockResolvedValue({ id: "member-1" });
    await expect(open()).resolves.toBeDefined();
  });

  it("usuário comum sem oficina continua vendo o onboarding", async () => {
    asRole("user");
    await expect(open()).resolves.toBeDefined();
  });
});
