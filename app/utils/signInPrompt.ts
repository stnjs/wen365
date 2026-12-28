import type { ButtonProps, EmptyProps } from "@nuxt/ui";
import { errorStatus } from "~/composables/queries/refusedReads";
import { siweConfig } from "~/config/siwe";

// Once the server accepts the signature, the Session refreshes and the refused
// query reads again (useRefetchOnSignIn). A refusal in the wallet leaves the
// prompt, and its button, as they were.
const connectWallet: ButtonProps = {
  label: "Connect wallet",
  icon: "i-lucide-wallet",
  color: "neutral",
  variant: "subtle",
  onClick: () => void siweConfig.signIn().catch(() => undefined),
};

/** What to show in place of `subject` when the server refused its read; null for any other failure. */
export function signInPrompt(error: unknown, subject: string): EmptyProps | null {
  switch (errorStatus(error)) {
    case 401:
      return {
        icon: "i-lucide-wallet",
        title: "Your session has expired",
        description: `Sign in with your wallet again to see your ${subject}.`,
        actions: [connectWallet],
      };
    case 403:
      return {
        icon: "i-lucide-wallet",
        title: "Your session is for another wallet",
        description: `Sign in with the connected wallet to see its ${subject}.`,
        actions: [connectWallet],
      };
    default:
      return null;
  }
}
