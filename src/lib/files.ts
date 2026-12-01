import { rm } from "node:fs/promises";
import { basename, join, resolve, sep } from "node:path";

/** Nome seguro para gravar em disco: sem caminhos (../), só caracteres simples. */
export function safeFileName(name: string) {
  const base = basename(name.replaceAll("\\", "/"))
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^[.-]+/, "")
    .slice(-100);
  return `${Date.now()}-${base || "arquivo"}`;
}

export function isImageFile(file: { type?: string }) {
  return Boolean(file.type?.startsWith("image/"));
}

/**
 * Caminho absoluto de um arquivo dentro de `storage/<slug da oficina>/`, ou null
 * se o caminho tentar sair dessa pasta (por exemplo com `..` para outra oficina).
 */
export function resolveOrgFilePath(
  storageDir: string,
  orgSlug: string,
  parts: string[],
) {
  if (!orgSlug || orgSlug.includes("/") || orgSlug.includes("\\")) return null;
  const orgDir = resolve(storageDir, orgSlug);
  const filePath = resolve(orgDir, ...parts);
  return filePath.startsWith(orgDir + sep) ? filePath : null;
}

const STORAGE_URL_PREFIX = "/api/storage/";

/** Apaga do disco os arquivos servidos por /api/storage/<slug>/... Falhas só vão para o log. */
export async function deleteStoredFiles(urls: string[]) {
  const storageDir = join(process.cwd(), "storage");
  for (const url of urls) {
    if (!url.startsWith(STORAGE_URL_PREFIX)) continue;
    const [slug, ...parts] = url.slice(STORAGE_URL_PREFIX.length).split("/");
    const filePath = resolveOrgFilePath(storageDir, slug, parts);
    if (!filePath) continue;
    await rm(filePath, { force: true }).catch((error) =>
      console.error("Falha ao apagar arquivo:", filePath, error),
    );
  }
}

const MAX_SIGNATURE_BYTES = 500_000;

/** Assinatura válida: imagem PNG em data URL base64, com tamanho limitado. */
export function isValidSignature(value: unknown): value is string {
  if (typeof value !== "string" || value.length > MAX_SIGNATURE_BYTES * 1.4) {
    return false;
  }
  return /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
}
