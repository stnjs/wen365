import {
  createClient,
  custom,
  decodeDeployData,
  erc6492SignatureValidatorAbi,
  erc6492SignatureValidatorByteCode,
  type Chain,
  type Hex,
} from "viem";
import { toCoinbaseSmartAccount } from "viem/account-abstraction";
import { privateKeyToAccount } from "viem/accounts";
import { base, baseSepolia } from "viem/chains";
import { makeAlchemyToken } from "../../factories/alchemy";
import { makeAlchemyTransfer, transfersPage } from "../../factories/alchemyTransfers";

/**
 * A Nitro plugin that only test/nuxt/api/portfolioRoutes.test.ts loads into its
 * booted server. It stands in for the network at the server's global fetch,
 * which Nitro's `$fetch` and viem both call for absolute URLs: Alchemy answers
 * per signed-in Wallet below, and every other outside call fails as an
 * unreachable host would. Supabase answers two calls: "no Wallet row" (what a
 * Wallet with no Snapshots yet gets), so the Portfolio and history routes can
 * answer, and `spend_nonce`, which records each sign-in nonce as Postgres
 * would. WalletConnect's RPC knows one smart contract wallet and never answers
 * for any other, since an ordinary wallet's sign-in must not wait for it. The
 * Wallet registration in Supabase never blocks a sign-in.
 */

/** Throwaway keys; each signs in as a Wallet whose Alchemy answers tell one story. */
export const WALLETS = {
  /** 1 ETH on Ethereum bought 2024-01-01, 1 ETH on Base with no history, and a dust Token. */
  mixed: privateKeyToAccount(`0x${"1".padStart(64, "0")}`),
  /** The same Portfolio; Base's transfer lists never run out of pages. */
  tooLong: privateKeyToAccount(`0x${"2".padStart(64, "0")}`),
  /** The same Portfolio; Arbitrum's transfer list answers a malformed page. */
  failing: privateKeyToAccount(`0x${"3".padStart(64, "0")}`),
  /** The same Portfolio; Alchemy answers HTTP 429 to every transfer list. */
  throttled: privateKeyToAccount(`0x${"4".padStart(64, "0")}`),
};

/**
 * A Coinbase Smart Wallet signing for `chain`, deployed nowhere yet. Its
 * 640-byte signature names no signer viem could recover, so only the RPC can
 * accept it.
 */
export const contractWalletOn = (chain: Chain) =>
  toCoinbaseSmartAccount({
    address: "0x0000000000000000000000000000000000000006",
    client: createClient({ chain, transport: custom({ request: async () => "0x" }) }),
    owners: [privateKeyToAccount(`0x${"5".padStart(64, "0")}`)],
    version: "1.1",
  });

/** A nonce `spend_nonce` cannot record, as before the project's Supabase has the function. */
export const UNRECORDABLE_NONCE = "unrecordable0nonce";
/** A nonce whose `spend_nonce` call cannot reach Supabase. */
export const UNREACHABLE_NONCE = "unreachable0nonce";

/** What the `spent_nonces` table's unique key holds, for this server's life. */
const spentNonces = new Set<string>();

function spendNonceAnswer(body: Record<string, unknown>): Response {
  const nonce = String(body.nonce_value);
  if (nonce === UNRECORDABLE_NONCE) {
    // What PostgREST answers a call to a function the database does not have.
    return Response.json(
      { code: "PGRST202", message: "Could not find the function", details: null, hint: null },
      { status: 404 },
    );
  }
  if (nonce === UNREACHABLE_NONCE) {
    throw new TypeError("fetch failed: supabase.test is unreachable");
  }
  const fresh = !spentNonces.has(nonce);
  spentNonces.add(nonce);
  return Response.json(fresh);
}

/** The real RPC's answers, read on 2026-12-28: a bare chain number, an accepted signature and a refused one. */
async function walletConnectRpcAnswer(url: URL, body: Record<string, unknown>): Promise<Response> {
  const chainId = url.searchParams.get("chainId") ?? "";
  if (!chainId.startsWith("eip155:")) {
    const description = `We don't support the chainId you provided: ${chainId}.`;
    return Response.json(
      { status: "FAILED", reasons: [{ field: "chainId", description }] },
      { status: 400 },
    );
  }
  const [call] = body.params as { data: Hex }[];
  const [signer, hash, signature] = decodeDeployData({
    abi: erc6492SignatureValidatorAbi,
    bytecode: erc6492SignatureValidatorByteCode,
    data: call?.data ?? "0x",
  }).args;
  const chain = chainId === `eip155:${baseSepolia.id}` ? baseSepolia : base;
  const wallet = await contractWalletOn(chain);
  if (signer !== wallet.address) return new Promise<never>(() => {});
  // viem writes the factory's address inside the signature in checksum casing.
  const accepted =
    chainId === `eip155:${chain.id}` && signature === (await wallet.sign({ hash })).toLowerCase();
  return Response.json({ jsonrpc: "2.0", id: body.id, result: accepted ? "0x01" : "0x00" });
}

const PRICE_AT = "2026-12-20T00:00:00Z";
const ETH_PRICE = [{ currency: "usd", value: "2000", lastUpdatedAt: PRICE_AT }];

function portfolioPage(address: string) {
  return {
    data: {
      pageKey: null,
      tokens: [
        makeAlchemyToken({ address, tokenPrices: ETH_PRICE }),
        makeAlchemyToken({ address, network: "base-mainnet", tokenPrices: ETH_PRICE }),
        makeAlchemyToken({
          address,
          tokenAddress: "0x00000000000000000000000000000000000000dd",
          tokenMetadata: { symbol: "DUST", decimals: 18, name: "Dust", logo: null },
          tokenPrices: [{ currency: "usd", value: "0.1", lastUpdatedAt: PRICE_AT }],
        }),
      ],
    },
  };
}

function transfersAnswer(network: string, params: Record<string, string | undefined>) {
  const address = (params.toAddress ?? params.fromAddress ?? "").toLowerCase();
  if (address === WALLETS.mixed.address.toLowerCase()) {
    return network === "eth-mainnet" && params.toAddress
      ? transfersPage([
          makeAlchemyTransfer({
            to: address,
            metadata: { blockTimestamp: "2024-01-01T00:00:00.000Z" },
          }),
        ])
      : transfersPage([]);
  }
  if (address === WALLETS.tooLong.address.toLowerCase() && network === "base-mainnet") {
    return transfersPage([makeAlchemyTransfer({ to: address })], "more");
  }
  if (address === WALLETS.failing.address.toLowerCase() && network === "arb-mainnet") {
    return { jsonrpc: "2.0", id: 1, result: { transfers: "broken" } };
  }
  return transfersPage([]);
}

function isThrottled(url: URL, body: Record<string, unknown>): boolean {
  if (url.hostname === "api.g.alchemy.com") return false;
  const [params] = body.params as Record<string, string | undefined>[];
  const address = (params?.toAddress ?? params?.fromAddress ?? "").toLowerCase();
  return address === WALLETS.throttled.address.toLowerCase();
}

function alchemyAnswer(url: URL, body: Record<string, unknown>): unknown {
  if (url.hostname === "api.g.alchemy.com") {
    const [owner] = body.addresses as { address: string }[];
    return portfolioPage(owner?.address.toLowerCase() ?? "");
  }
  const network = url.hostname.split(".")[0] ?? "";
  const [params] = body.params as Record<string, string | undefined>[];
  return transfersAnswer(network, params ?? {});
}

export default function portfolioRoutesStub(): void {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    if (url.hostname.endsWith(".alchemy.com")) {
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      if (isThrottled(url, body)) return Response.json({ error: "slow down" }, { status: 429 });
      return Response.json(alchemyAnswer(url, body));
    }
    if (url.hostname === "rpc.walletconnect.org") {
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      return walletConnectRpcAnswer(url, body);
    }
    if (url.hostname === "supabase.test" && url.pathname === "/rest/v1/rpc/spend_nonce") {
      return spendNonceAnswer(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
    }
    if (url.hostname === "supabase.test" && url.pathname === "/rest/v1/wallets") {
      // What PostgREST answers `.single()` when no row matches.
      return Response.json(
        { code: "PGRST116", message: "no rows", details: "", hint: null },
        { status: 406 },
      );
    }
    throw new TypeError(`fetch failed: ${url.hostname} is unreachable in route tests`);
  }) as typeof fetch;
}
