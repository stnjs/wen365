import {
  concat,
  createClient,
  custom,
  decodeDeployData,
  encodeAbiParameters,
  encodeErrorResult,
  encodeFunctionResult,
  erc6492SignatureValidatorAbi,
  erc6492SignatureValidatorByteCode,
  multicall3Abi,
  numberToHex,
  offchainLookupAbiItem,
  pad,
  parseAbiParameters,
  size,
  type Chain,
  type Hex,
} from "viem";
import { toCoinbaseSmartAccount } from "viem/account-abstraction";
import { privateKeyToAccount } from "viem/accounts";
import { arbitrum, base, baseSepolia, mainnet, optimism, polygon } from "viem/chains";

/**
 * WalletConnect's RPC for portfolioRoutes.plugin.ts, with the answers the real
 * one gave on 2026-12-28 to a bare chain number, an accepted signature, a
 * refused one, an authorization sent without an address to call and a request it
 * cannot read. The last is its only answer for Polygon. It is down for Optimism,
 * limits its requests for Arbitrum, and never answers for a wallet it does not
 * know, since an ordinary wallet's sign-in must not wait for it.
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

/** The contract `delegatedWalletOn` runs. */
const DELEGATE = "0x0000000000000000000000000000000000000007";
export const LOOKUP_HOST = "lookup.test";
/** Selector of ERC-1271's `isValidSignature`, which is also its answer for yes. */
const IS_VALID_SIGNATURE = "0x1626ba7e";
const YES = pad(IS_VALID_SIGNATURE, { dir: "right", size: 32 });

/**
 * An ordinary wallet running a contract (EIP-7702), signing in ERC-8010 form.
 * Base has the contract on chain, and there it wants LOOKUP_HOST asked before
 * it accepts any signature (EIP-3668). Ethereum does not have it on chain yet.
 */
export const delegatedWalletOn = (chain: Chain) => ({
  address: owner.address,
  async signMessage({ message }: { message: string }): Promise<Hex> {
    const { r, s, yParity } = await owner.signAuthorization({
      address: DELEGATE,
      chainId: chain.id,
      nonce: 0,
    });
    const suffix = encodeAbiParameters(
      parseAbiParameters(
        "(uint256 chainId, address delegation, uint256 nonce, uint8 yParity, uint256 r, uint256 s), address, bytes",
      ),
      [
        {
          chainId: BigInt(chain.id),
          delegation: DELEGATE,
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
});

interface Call {
  to?: string;
  data: Hex;
  authorizationList?: unknown[];
}

function delegatedWalletAnswer(chainId: string, call: Call | string): object {
  if (typeof call === "string") {
    // The code of the wallet's address, asked by eth_getCode.
    return { result: chainId === `eip155:${mainnet.id}` ? "0x" : concat(["0xef0100", DELEGATE]) };
  }
  if (call.authorizationList) {
    if (!call.to) {
      const message = "EIP-7702 transaction cannot be used to create contract";
      return { error: { code: -32000, message } };
    }
    const result = encodeFunctionResult({
      abi: multicall3Abi,
      functionName: "aggregate3",
      result: [{ success: true, returnData: YES }],
    });
    return { result };
  }
  if (!call.data.startsWith(IS_VALID_SIGNATURE)) return { result: YES };
  const lookup = encodeErrorResult({
    abi: [offchainLookupAbiItem],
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
  if (chainId === `eip155:${arbitrum.id}`) return new Response("slow down", { status: 429 });
  if (chainId === `eip155:${polygon.id}`) {
    const error = { code: -32602, message: "Invalid params" };
    return Response.json({ jsonrpc: "2.0", id: body.id, error });
  }
  const [call] = body.params as [Call | string];
  const answer =
    typeof call === "string" || call.to || call.authorizationList
      ? delegatedWalletAnswer(chainId, call)
      : await contractWalletAnswer(chainId, call.data);
  return Response.json({ jsonrpc: "2.0", id: body.id, ...answer });
}
