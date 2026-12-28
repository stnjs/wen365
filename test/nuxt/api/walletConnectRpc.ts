import {
  concat,
  createClient,
  custom,
  decodeDeployData,
  encodeAbiParameters,
  encodeErrorResult,
  erc6492SignatureValidatorAbi,
  erc6492SignatureValidatorByteCode,
  numberToHex,
  pad,
  parseAbi,
  parseAbiParameters,
  size,
  type Chain,
  type Hex,
} from "viem";
import { toCoinbaseSmartAccount } from "viem/account-abstraction";
import { privateKeyToAccount } from "viem/accounts";
import { base, baseSepolia, optimism } from "viem/chains";

/**
 * WalletConnect's RPC for portfolioRoutes.plugin.ts, with the answers the real
 * one gave on 2026-12-28 to a bare chain number, an accepted signature and a
 * refused one. It is down for Optimism, and it never answers for a wallet it
 * does not know, since an ordinary wallet's sign-in must not wait for it.
 */

const owner = privateKeyToAccount(`0x${"5".padStart(64, "0")}`);

/**
 * A Coinbase Smart Wallet signing for `chain`, deployed nowhere yet. Its
 * 640-byte signature names no signer viem could recover, so only the RPC can
 * accept it.
 */
export const contractWalletOn = (chain: Chain) =>
  toCoinbaseSmartAccount({
    address: "0x0000000000000000000000000000000000000006",
    client: createClient({ chain, transport: custom({ request: async () => "0x" }) }),
    owners: [owner],
    version: "1.1",
  });

const LOOKUP_CONTRACT = "0x0000000000000000000000000000000000000007";
export const LOOKUP_HOST = "lookup.test";
/** Selector of ERC-1271's `isValidSignature`, which is also its answer for yes. */
const IS_VALID_SIGNATURE = "0x1626ba7e";

/**
 * An ordinary wallet running a contract (EIP-7702) that wants LOOKUP_HOST asked
 * before it accepts any signature (EIP-3668). It signs in ERC-8010 form.
 */
export const lookupWallet = {
  address: owner.address,
  async signMessage({ message }: { message: string }): Promise<Hex> {
    const { r, s, yParity } = await owner.signAuthorization({
      address: LOOKUP_CONTRACT,
      chainId: base.id,
      nonce: 0,
    });
    const suffix = encodeAbiParameters(
      parseAbiParameters(
        "(uint256 chainId, address delegation, uint256 nonce, uint8 yParity, uint256 r, uint256 s), address, bytes",
      ),
      [
        {
          chainId: BigInt(base.id),
          delegation: LOOKUP_CONTRACT,
          nonce: BigInt(0),
          yParity: yParity ?? 0,
          r: BigInt(r),
          s: BigInt(s),
        },
        owner.address,
        "0x",
      ],
    );
    return concat([
      await owner.signMessage({ message }),
      suffix,
      numberToHex(size(suffix), { size: 32 }),
      `0x${"8010".repeat(16)}`,
    ]);
  },
};

function lookupWalletAnswer(method: unknown, data: Hex): object {
  if (method === "eth_getCode") return { result: concat(["0xef0100", LOOKUP_CONTRACT]) };
  if (!data.startsWith(IS_VALID_SIGNATURE)) {
    return { result: pad(IS_VALID_SIGNATURE, { dir: "right", size: 32 }) };
  }
  const lookup = encodeErrorResult({
    abi: parseAbi([
      "error OffchainLookup(address sender, string[] urls, bytes callData, bytes4 callback, bytes extraData)",
    ]),
    args: [owner.address, [`http://${LOOKUP_HOST}/`], "0x", "0x00000001", "0x"],
  });
  return { error: { code: 3, message: "execution reverted", data: lookup } };
}

async function contractWalletAnswer(chainId: string, data: Hex): Promise<object> {
  const [signer, hash, signature] = decodeDeployData({
    abi: erc6492SignatureValidatorAbi,
    bytecode: erc6492SignatureValidatorByteCode,
    data,
  }).args;
  const chain = chainId === `eip155:${baseSepolia.id}` ? baseSepolia : base;
  const wallet = await contractWalletOn(chain);
  if (signer !== wallet.address) return new Promise<never>(() => {});
  // viem writes the factory's address inside the signature in checksum casing.
  const accepted =
    chainId === `eip155:${chain.id}` && signature === (await wallet.sign({ hash })).toLowerCase();
  return { result: accepted ? "0x01" : "0x00" };
}

export async function walletConnectRpcAnswer(
  url: URL,
  body: Record<string, unknown>,
): Promise<Response> {
  const chainId = url.searchParams.get("chainId") ?? "";
  if (!chainId.startsWith("eip155:")) {
    const description = `We don't support the chainId you provided: ${chainId}.`;
    return Response.json(
      { status: "FAILED", reasons: [{ field: "chainId", description }] },
      { status: 400 },
    );
  }
  if (chainId === `eip155:${optimism.id}`) return new Response("down", { status: 503 });
  const [call] = body.params as [string | { to?: string; data: Hex }];
  const answer =
    typeof call === "string" || call.to
      ? lookupWalletAnswer(body.method, typeof call === "string" ? "0x" : call.data)
      : await contractWalletAnswer(chainId, call.data);
  return Response.json({ jsonrpc: "2.0", id: body.id, ...answer });
}
