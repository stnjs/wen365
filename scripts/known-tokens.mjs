// @ts-check
import { writeFile } from "node:fs/promises";
import process from "node:process";
import { fileURLToPath } from "node:url";
import * as prettier from "prettier";
import { z } from "zod";
import { NETWORKS } from "../shared/config/networks.ts";
import { isMain } from "./agent-workflow/lib/cli.mjs";

/**
 * Writes the known-Token list, `server/constants/knownTokens.ts`: the contracts of
 * CoinGecko's top coins by market value on each supported Network, so the
 * holding-period tracker can read a held Token's sends on a Network it has
 * left (ADR-0007). Run `pnpm known-tokens` now and then, and review the diff.
 */

const API = "https://api.coingecko.com/api/v3";
/** CoinGecko's largest page of its markets answer; one call, no key. */
const TOP_COINS = 250;
const OUTPUT = fileURLToPath(new URL("../server/constants/knownTokens.ts", import.meta.url));
const CONTRACT = /^0x[0-9a-f]{40}$/;

const TopCoinsSchema = z.array(z.object({ id: z.string(), symbol: z.string() }));
const CoinsSchema = z.array(
  z.object({
    id: z.string(),
    platforms: z.record(z.string(), z.string().nullable()).optional(),
  }),
);

/** @typedef {{ coingeckoId: string, symbol: string, contracts: Record<string, string> }} KnownTokenRow */

/**
 * Each top coin with a contract on at least two supported Networks, since a
 * contract on one alone carries nothing across. Sorted by CoinGecko id, so a
 * rerun's diff shows only real changes, not moves in market value.
 *
 * @param {readonly { id: string, symbol: string }[]} topCoins CoinGecko's `/coins/markets` answer
 * @param {readonly { id: string, platforms?: Record<string, string | null> }[]} coins CoinGecko's `/coins/list?include_platform=true` answer
 * @param {readonly { alchemySlug: string, coingeckoPlatform: string }[]} networks
 * @returns {KnownTokenRow[]}
 */
export function knownTokenRows(topCoins, coins, networks) {
  const platformsById = new Map(coins.map(coin => [coin.id, coin.platforms ?? {}]));
  /** @type {KnownTokenRow[]} */
  const rows = [];
  for (const coin of topCoins) {
    const platforms = platformsById.get(coin.id) ?? {};
    /** @type {Record<string, string>} */
    const contracts = {};
    for (const network of networks) {
      const contract = platforms[network.coingeckoPlatform]?.toLowerCase();
      if (contract && CONTRACT.test(contract)) contracts[network.alchemySlug] = contract;
    }
    if (Object.keys(contracts).length >= 2) {
      rows.push({ coingeckoId: coin.id, symbol: coin.symbol.toUpperCase(), contracts });
    }
  }
  return rows.sort((a, b) => a.coingeckoId.localeCompare(b.coingeckoId));
}

/** @param {string} path */
async function getJson(path) {
  const response = await fetch(`${API}${path}`, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`CoinGecko answered ${response.status} for ${path}`);
  return response.json();
}

/** @param {KnownTokenRow[]} rows */
function render(rows) {
  return `// Written by \`pnpm known-tokens\` from CoinGecko's top ${TOP_COINS} coins by market value.
// Rerun it to refresh the list and review the diff; never edit it by hand.
import type { NetworkId } from "#shared/config/networks";

export interface KnownToken {
  coingeckoId: string;
  symbol: string;
  /** Lowercase contract Address on each supported Network CoinGecko links. */
  contracts: Partial<Record<NetworkId, string>>;
}

export const KNOWN_TOKENS: readonly KnownToken[] = ${JSON.stringify(rows)};
`;
}

async function main() {
  const topCoins = TopCoinsSchema.parse(
    await getJson(`/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=${TOP_COINS}`),
  );
  const coins = CoinsSchema.parse(await getJson("/coins/list?include_platform=true"));
  const rows = knownTokenRows(topCoins, coins, NETWORKS);
  const options = await prettier.resolveConfig(OUTPUT);
  await writeFile(OUTPUT, await prettier.format(render(rows), { ...options, filepath: OUTPUT }));
  process.stdout.write(`${rows.length} known Tokens written to server/constants/knownTokens.ts\n`);
}

if (isMain(import.meta.url)) {
  main().catch(error => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
