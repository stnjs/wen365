import type { Address } from "viem";
import { createPublicClient, custom, http, getAddress } from "viem";
import {
  internal,
  normalizeUpstreamError,
  preconditionFailed,
  unauthorized,
  validation,
  toHttp,
} from "@server/errors";
import { validateSiweMessage } from "@server/utils/authUtils";
import { startSession } from "@server/utils/startSession";
import { logError } from "@server/utils/logger";
import { validateBody } from "@server/utils/validation";
import { VerifyBodySchema } from "@server/types/auth";
import { reposFromEvent } from "@server/repos";
import { NETWORK_BY_CHAIN_ID } from "#shared/config/networks";

/** viem's errors carry an HTTP status or a JSON-RPC code, depending on where the RPC failed. */
type RpcError = Error & { details?: string; status?: number; code?: number };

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

    // A spent nonce's record lasts until this expiry, so a nonce must carry one.
    if (!nonceExpiresAt || nonceExpiresAt < Date.now()) {
      throw preconditionFailed("Nonce has expired — request a new nonce");
    }

    const siweMessage = validateSiweMessage(message, host, origin);

    if (siweMessage.nonce !== storedNonce) {
      throw preconditionFailed("SIWE nonce does not match stored nonce");
    }

    normalizedAddress = getAddress(siweMessage.address);

    const chainIdNumber = siweMessage.chainId;
    // A smart contract wallet's owners can differ per chain, so a chain the app
    // does not support, such as a test chain, must not vouch for the Address.
    if (!(chainIdNumber in NETWORK_BY_CHAIN_ID)) {
      throw validation("Unsupported chainId");
    }

    // viem answers "not valid" when the RPC fails too, so a failure is noted here.
    let rpcFailure: unknown;
    const rpc = http(
      `https://rpc.walletconnect.org/v1/?chainId=eip155:${chainIdNumber}&projectId=${projectId}`,
    )({});
    const publicClient = createPublicClient({
      // viem would otherwise fetch any URL a wallet's contract names (EIP-3668).
      ccipRead: false,
      transport: custom(
        {
          async request(args) {
            try {
              return await rpc.request(args);
            } catch (err) {
              const { name, details, status, code } = err as RpcError;
              // A revert is the contract's refusal, not a failure.
              if (!/revert/i.test(details ?? "")) rpcFailure = { name, statusCode: status ?? code };
              throw err;
            }
          },
        },
        // `rpc` has already retried.
        { retryCount: 0 },
      ),
    });

    const isValid = await publicClient
      .verifyMessage({
        message,
        address: normalizedAddress,
        signature: signature as `0x${string}`,
        // Recovers an ordinary wallet's signer here first; asks the RPC only when that fails.
        mode: "eoa",
        // Multicall3, which has this address on every supported Network. Without it viem's
        // check of an ERC-8010 signature is one that Ethereum, Arbitrum and Polygon refuse.
        multicallAddress: "0xcA11bde05977b3631167028862bE2a173976CA11",
      })
      // viem's error message can hold the signature, which must not be logged.
      .catch(() => false);

    if (!isValid && rpcFailure) {
      throw normalizeUpstreamError("walletconnect", rpcFailure);
    }

    if (!isValid) {
      throw unauthorized("Invalid signature", {
        details: { address: normalizedAddress },
      });
    }

    // Spent only once the signature holds, so a forged signature cannot use up the nonce.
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
