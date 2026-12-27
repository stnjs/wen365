import { SUPPORTED_NETWORKS } from "@server/config/networks";
import { NETWORK_BY_ID, type NetworkId } from "#shared/config/networks";
import { fetchWithRetry } from "@server/utils/retryUtils";
import { logInfo } from "@server/utils/logger";
import { upstreamFailed, wrapUpstream } from "@server/errors";
import type { TokenRef, Transfer, TransferHistory, TransferSource } from "../transferSource";
import { type AlchemyAssetTransfer, AlchemyAssetTransfersResponseSchema } from "./transferSchemas";

/** Pages of 1,000 transfers per list; a list needing more marks its Network as too long (ADR-0007). */
export const MAX_TRANSFER_PAGES = 10;
const PAGE_SIZE = "0x3e8";
/**
 * Calls in flight at once. One call costs 120 compute units and the free plan
 * allows 300 a second; two at a time limits bursts but not the rate, so fast
 * answers can still draw a 429, which fetchWithRetry retries with backoff.
 */
const CONCURRENCY = 2;
/** Alchemy lists internal (contract-sent) native transfers only on these Networks. */
const INTERNAL_TRANSFER_NETWORKS: ReadonlySet<NetworkId> = new Set([
  "eth-mainnet",
  "matic-mainnet",
  "base-mainnet",
]);
const NATIVE_DECIMALS = 18;

type Direction = Transfer["direction"];

interface ListResult {
  transfers: AlchemyAssetTransfer[];
  truncated: boolean;
  calls: number;
}

async function getPage(
  url: string,
  params: Record<string, unknown>,
): Promise<{ transfers: AlchemyAssetTransfer[]; pageKey?: string }> {
  const response = await wrapUpstream("alchemy", () =>
    fetchWithRetry<unknown>(
      url,
      {
        method: "POST",
        body: { id: 1, jsonrpc: "2.0", method: "alchemy_getAssetTransfers", params: [params] },
        timeout: 30000,
      },
      { maxRetries: 3, baseDelay: 1000 },
    ),
  );

  const parsed = AlchemyAssetTransfersResponseSchema.safeParse(response);
  if (!parsed.success) {
    throw upstreamFailed("alchemy", {
      details: { reason: "contract_violation" },
      cause: parsed.error,
    });
  }
  if ("error" in parsed.data) {
    throw upstreamFailed("alchemy", {
      details: { reason: "rpc_error", code: parsed.data.error.code },
    });
  }
  return parsed.data.result;
}

async function listDirection(
  apiKey: string,
  network: NetworkId,
  walletAddress: string,
  direction: Direction,
  contracts: string[],
  readFailed: () => boolean,
): Promise<ListResult> {
  const url = `https://${NETWORK_BY_ID[network].providerSlugs.alchemy}.g.alchemy.com/v2/${apiKey}`;
  const category = [
    "external",
    ...(INTERNAL_TRANSFER_NETWORKS.has(network) ? ["internal"] : []),
    // An empty contract filter would mean every ERC-20, spam included.
    ...(contracts.length > 0 ? ["erc20"] : []),
  ];
  const baseParams: Record<string, unknown> = {
    fromBlock: "0x0",
    toBlock: "latest",
    [direction === "in" ? "toAddress" : "fromAddress"]: walletAddress,
    category,
    ...(contracts.length > 0 ? { contractAddresses: contracts } : {}),
    withMetadata: true,
    excludeZeroValue: true,
    maxCount: PAGE_SIZE,
    order: "asc",
  };

  const transfers: AlchemyAssetTransfer[] = [];
  let pageKey: string | undefined;
  let calls = 0;
  do {
    // Another list has failed the read, so the rest of this one goes unused.
    if (readFailed()) return { transfers: [], truncated: false, calls };
    if (calls >= MAX_TRANSFER_PAGES) return { transfers: [], truncated: true, calls };
    const page = await getPage(url, pageKey ? { ...baseParams, pageKey } : baseParams);
    transfers.push(...page.transfers);
    pageKey = page.pageKey || undefined;
    calls++;
  } while (pageKey);

  return { transfers, truncated: false, calls };
}

function toTransfer(
  raw: AlchemyAssetTransfer,
  network: NetworkId,
  direction: Direction,
): Transfer | null {
  const native = raw.category === "external" || raw.category === "internal";
  const decimals = raw.rawContract.decimal
    ? Number.parseInt(raw.rawContract.decimal, 16)
    : native
      ? NATIVE_DECIMALS
      : null;
  // Without an amount or decimals the transfer cannot be placed; the balance
  // squaring then shows those units as date unknown rather than guessing.
  if (raw.rawContract.value === null || decimals === null || Number.isNaN(decimals)) return null;

  let amount: bigint;
  try {
    amount = BigInt(raw.rawContract.value);
  } catch (err) {
    throw upstreamFailed("alchemy", {
      details: { reason: "transfer_contract_violation" },
      cause: err,
    });
  }

  return {
    id: `${direction}:${raw.uniqueId}`,
    transactionHash: raw.hash,
    network,
    tokenAddress: native ? null : (raw.rawContract.address?.toLowerCase() ?? null),
    symbol: raw.asset,
    decimals,
    amount,
    direction,
    timestamp: raw.metadata.blockTimestamp,
  };
}

/**
 * Runs tasks with at most `limit` in flight; rejects on the first failure and
 * starts no task after it, since the read has already failed. Each task is
 * told whether that has happened, so one already running can stop early.
 */
async function runLimited<T>(
  tasks: ((failed: () => boolean) => Promise<T>)[],
  limit: number,
): Promise<T[]> {
  const results: T[] = new Array(tasks.length);
  let next = 0;
  let failed = false;
  const hasFailed = () => failed;
  const worker = async () => {
    for (let index = next++; !failed && index < tasks.length; index = next++) {
      const task = tasks[index];
      try {
        if (task) results[index] = await task(hasFailed);
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
  return results;
}

export function createAlchemyTransferSource(
  alchemyApiKey: string,
  networks: readonly NetworkId[] = SUPPORTED_NETWORKS,
): TransferSource {
  return {
    async listTransfers(walletAddress, tokens: readonly TokenRef[]): Promise<TransferHistory> {
      const started = Date.now();
      const address = walletAddress.toLowerCase();
      const jobs = networks.flatMap(network => {
        const contracts = [
          ...new Set(
            tokens.flatMap(t =>
              t.network === network && t.tokenAddress ? [t.tokenAddress.toLowerCase()] : [],
            ),
          ),
        ];
        return (["in", "out"] as const).map(direction => ({ network, direction, contracts }));
      });

      const lists = await runLimited(
        jobs.map(job => async (readFailed: () => boolean) => ({
          job,
          list: await listDirection(
            alchemyApiKey,
            job.network,
            address,
            job.direction,
            job.contracts,
            readFailed,
          ),
        })),
        CONCURRENCY,
      );

      const truncatedNetworks = [
        ...new Set(lists.filter(({ list }) => list.truncated).map(({ job }) => job.network)),
      ];
      const seen = new Set<string>();
      const transfers: Transfer[] = [];
      lists.forEach(({ job, list }) => {
        if (truncatedNetworks.includes(job.network)) return;
        for (const raw of list.transfers) {
          // A transfer to oneself moves nothing.
          if (raw.from.toLowerCase() === raw.to?.toLowerCase()) continue;
          const transfer = toTransfer(raw, job.network, job.direction);
          if (!transfer || seen.has(transfer.id)) continue;
          seen.add(transfer.id);
          transfers.push(transfer);
        }
      });

      logInfo("Transfer history read", {
        calls: lists.reduce((sum, { list }) => sum + list.calls, 0),
        ms: Date.now() - started,
        networks: networks.length,
        truncatedNetworks,
      });
      return { transfers, truncatedNetworks };
    },
  };
}
