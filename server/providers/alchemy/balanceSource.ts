import { SUPPORTED_NETWORKS } from "@server/config/networks";
import { NETWORK_BY_ID, type NetworkId } from "#shared/config/networks";
import { fetchWithRetry } from "@server/utils/retryUtils";
import { upstreamFailed, wrapUpstream } from "@server/errors";
import type { BalanceSource } from "../balanceSource";
import {
  type AlchemyToken,
  type AlchemyTokensByAddressResponse,
  parseAlchemyResponse,
  TokenDtoFromAlchemySchema,
} from "./schemas";

const MAX_PAGES = 100;

export async function getAlchemyTokensByAddress(
  walletAddress: string,
  alchemyApiKey: string,
  networks: readonly NetworkId[],
  pageKey?: string,
): Promise<AlchemyTokensByAddressResponse> {
  const requestBody: {
    addresses: Array<{ address: string; networks: string[] }>;
    pageKey?: string;
  } = {
    addresses: [
      {
        address: walletAddress,
        networks: networks.map(id => NETWORK_BY_ID[id].providerSlugs.alchemy),
      },
    ],
    pageKey: pageKey || undefined,
  };

  const url = `https://api.g.alchemy.com/data/v1/${alchemyApiKey}/assets/tokens/by-address`;

  const response = await wrapUpstream("alchemy", () =>
    fetchWithRetry<unknown>(
      url,
      {
        method: "POST",
        body: requestBody,
        timeout: 30000,
      },
      {
        maxRetries: 3,
        baseDelay: 1000,
      },
    ),
  );

  // Upstream contract violation is an upstream failure, not a client validation error.
  try {
    return parseAlchemyResponse(response);
  } catch (err) {
    throw upstreamFailed("alchemy", {
      details: { reason: "contract_violation" },
      cause: err,
    });
  }
}

/** Follows `pageKey` until Alchemy reports no more pages. */
async function fetchAllAlchemyPages(
  walletAddress: string,
  alchemyApiKey: string,
  networks: readonly NetworkId[],
): Promise<AlchemyToken[]> {
  const allTokens: AlchemyToken[] = [];
  let pageKey: string | undefined = undefined;
  let pageCount = 0;

  do {
    if (pageCount >= MAX_PAGES) {
      throw upstreamFailed("alchemy", {
        details: { reason: "max_pages_reached", maxPages: MAX_PAGES },
      });
    }

    const response = await getAlchemyTokensByAddress(
      walletAddress,
      alchemyApiKey,
      networks,
      pageKey,
    );
    allTokens.push(...response.data.tokens);
    pageKey = response.data.pageKey || undefined;
    pageCount++;
  } while (pageKey);

  return allTokens;
}

// Falls back to the registry's native-token metadata only when Alchemy
// returns nothing of its own for a native token (`tokenAddress === null`).
function enrichNativeTokenMetadata(token: AlchemyToken): AlchemyToken {
  if (token.tokenAddress) {
    return token;
  }

  const hasMetadata =
    token.tokenMetadata.symbol ||
    token.tokenMetadata.name ||
    token.tokenMetadata.decimals !== null ||
    token.tokenMetadata.logo;

  if (hasMetadata) {
    return token;
  }

  return {
    ...token,
    tokenMetadata: NETWORK_BY_ID[token.network].nativeToken,
  };
}

export function createAlchemyBalanceSource(
  alchemyApiKey: string,
  networks: readonly NetworkId[] = SUPPORTED_NETWORKS,
): BalanceSource {
  return {
    async listTokens(walletAddress) {
      const pages = await fetchAllAlchemyPages(walletAddress, alchemyApiKey, networks);
      const enriched = pages.map(enrichNativeTokenMetadata);

      // Any ZodError here is an Alchemy contract violation — re-raise as upstream.
      try {
        return enriched.map(token => TokenDtoFromAlchemySchema.parse(token));
      } catch (err) {
        throw upstreamFailed("alchemy", {
          details: { reason: "token_contract_violation" },
          cause: err,
        });
      }
    },
  };
}
