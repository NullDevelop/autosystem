import { headers } from "next/headers";
import { getClientIp } from "@/lib/rate-limit";

/**
 * Evidência de quem assinou pelo link público: IP e navegador da requisição.
 * Fica gravada junto com a assinatura e aparece no PDF.
 */
export async function getSignatureEvidence() {
  const requestHeaders = await headers();
  const ip = getClientIp(requestHeaders);
  return {
    signedIp: ip === "unknown" ? null : ip.slice(0, 64),
    signedUserAgent: requestHeaders.get("user-agent")?.slice(0, 300) ?? null,
  };
}
