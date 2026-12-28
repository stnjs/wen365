import type { EmptyProps } from "@nuxt/ui";
import { errorStatus, isRefused } from "~/composables/queries/refusedReads";

/**
 * What to show in place of `subject` when the server refused its read; null for
 * any other failure. It has no button: the page's one Connect wallet button is
 * at the top right (ConnectWalletButton).
 */
export function signInPrompt(error: unknown, subject: string): EmptyProps | null {
  if (!isRefused(error)) return null;
  return {
    icon: "i-lucide-wallet",
    title:
      errorStatus(error) === 403
        ? "Your session is for another wallet"
        : "Your session has expired",
    description: `Connect your wallet to see your ${subject}.`,
  };
}
