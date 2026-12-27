import { describe, it, expect } from "vitest";
import { lotExplorerLink } from "~/components/holdingPeriod/holdingPeriodView";
import { makeDatedLot, makeUndatedLot } from "../../../factories/lots";

// Intent: the lot-explorer-links contract, AC-2 — a dated Lot links to its
// arrival's transaction on the Block explorer of the Network it arrived on, and
// a Lot with its date unknown to the Address's transfers of that Token on the
// Token's own Network.

const ADDRESS = "0x00000000000000000000000000000000000000aa";
const HASH = `0x${"3c".repeat(32)}`;
const LINK_CONTRACT = "0x0000000000000000000000000000000000000002";

function token(
  network: NetworkId,
  tokenAddress: string | null,
  symbol: string,
  lots: LotDto[],
): TokenLotsDto {
  return {
    network,
    tokenAddress,
    tokenMetadata: { symbol, name: symbol, decimals: 18, logo: null },
    tokenPrice: 1,
    tokenBalance: 1,
    tokenValue: 1,
    historyTooLong: false,
    lots,
  };
}

describe("lotExplorerLink", () => {
  it("opens a Polygon arrival on PolygonScan", () => {
    const lot = makeDatedLot("2026-01-10", 1, 10, "transfer", {
      network: "matic-mainnet",
      transactionHash: HASH,
    });

    const link = lotExplorerLink(lot, token("matic-mainnet", null, "POL", [lot]), ADDRESS);

    expect(link).toEqual({
      href: `https://polygonscan.com/tx/${HASH}`,
      destination: "its arrival on PolygonScan",
    });
  });

  it("opens a Lot carried from Ethereum to Base on Etherscan", () => {
    const lot = makeDatedLot("2025-02-22", 1.25, 4056.4, "bridge", {
      network: "eth-mainnet",
      transactionHash: HASH,
    });

    const link = lotExplorerLink(lot, token("base-mainnet", null, "ETH", [lot]), ADDRESS);

    expect(link).toEqual({
      href: `https://etherscan.io/tx/${HASH}`,
      destination: "its arrival on Etherscan",
    });
  });

  it("opens the Address's transfers of an ERC-20 for a Lot with its date unknown", () => {
    const lot = makeUndatedLot(65, 963.3);

    const link = lotExplorerLink(lot, token("eth-mainnet", LINK_CONTRACT, "LINK", [lot]), ADDRESS);

    expect(link).toEqual({
      href: `https://etherscan.io/token/${LINK_CONTRACT}?a=${ADDRESS}`,
      destination: "your LINK transfers on Etherscan",
    });
  });

  it("opens the Address's page for a native Token's Lot with its date unknown", () => {
    const lot = makeUndatedLot(210, 174.3);

    const link = lotExplorerLink(lot, token("matic-mainnet", null, "POL", [lot]), ADDRESS);

    expect(link).toEqual({
      href: `https://polygonscan.com/address/${ADDRESS}`,
      destination: "your POL transfers on PolygonScan",
    });
  });
});
