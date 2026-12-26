import type { Address } from "viem";
import { createPublicClient, http, getAddress } from "viem";
import { internal, preconditionFailed, unauthorized, validation, toHttp } from "@server/errors";
import { validateSiweMessage } from "@server/utils/authUtils";
import { startSession } from "@server/utils/startSession";
import { logError } from "@server/utils/logger";
import { validateBody } from "@server/utils/validation";
import { VerifyBodySchema } from "@server/types/auth";
import { reposFromEvent } from "@server/repos";

const REQUEST_TIMEOUT_MS = 60000;

export default defineEventHandler(async event => {
  const requestId = crypto.randomUUID();
  let normalizedAddress: Address | undefined;

  try {
    const config = useRuntimeConfig(event);
    const projectId = config.public.reownProjectId;

    if (!projectId) {
      throw internal("Server configuration error: missing reownProjectId");
    }

    const host = getHeader(event, "host") || "";
    const protocol = getHeader(event, "x-forwarded-proto") || "http";
    const origin = `${protocol}://${host}`;

    const { message, signature } = await validateBody(event, VerifyBodySchema);

    const session = await getUserSession(event);
    const storedNonce = session.nonce;
    const nonceExpiresAt = session.nonceExpiresAt;

    if (!storedNonce) {
      throw preconditionFailed("Nonce not found — request a new nonce first");
    }

    // The server sets an expiry with every nonce; without one, nothing would
    // tell the record of a spent nonce how long to stay.
    if (!nonceExpiresAt || nonceExpiresAt < Date.now()) {
      throw preconditionFailed("Nonce has expired — request a new nonce");
    }

    const siweMessage = validateSiweMessage(message, host, origin);

    if (siweMessage.nonce !== storedNonce) {
      throw preconditionFailed("SIWE nonce does not match stored nonce");
    }

    normalizedAddress = getAddress(siweMessage.address);

    const chainIdNumber = siweMessage.chainId;
    if (chainIdNumber <= 0) {
      throw validation("Invalid chainId");
    }

    const publicClient = createPublicClient({
      transport: http(
        `https://rpc.walletconnect.org/v1/?chainId=${chainIdNumber}&projectId=${projectId}`,
        { timeout: REQUEST_TIMEOUT_MS },
      ),
    });

    const isValid = await publicClient.verifyMessage({
      message,
      address: normalizedAddress,
      signature: signature as `0x${string}`,
    });

    if (!isValid) {
      throw unauthorized("Invalid signature", {
        details: { address: normalizedAddress },
      });
    }

    // Spent only once the signature holds, so a forged signature cannot use up
    // the nonce. The cookie that carried it stays valid until it expires, so the
    // server-side record is what makes it sign in once.
    const { wallets, nonces } = reposFromEvent(event);
    if (!(await nonces.spend(storedNonce, new Date(nonceExpiresAt)))) {
      throw preconditionFailed("Nonce already used — request a new nonce");
    }

    await startSession(event, { address: normalizedAddress, chainId: chainIdNumber });

    // Fire-and-forget Wallet registration. Logged but never blocking.
    wallets.getOrCreate(normalizedAddress).catch(err => {
      logError("Failed to register Wallet post-auth", {
        requestId,
        address: normalizedAddress,
        cause: err instanceof Error ? err.message : err,
      });
    });

    return { success: true };
  } catch (err) {
    // Clear session on any auth failure. Ignore cleanup errors.
    await clearUserSession(event).catch(() => {});
    logError("Authentication failed", {
      requestId,
      address: normalizedAddress,
      cause: err instanceof Error ? err.message : err,
    });
    toHttp(err, event);
  }
});
