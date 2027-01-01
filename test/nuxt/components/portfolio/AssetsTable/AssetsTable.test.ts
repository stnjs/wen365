// Reproduction for issue #41: the Assets table pagination control falls out of
// sync with the rows shown after a search or a sort started from page 2.
// Real UTable and UPagination run here, because the bug is between the two.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import AssetsTable from "~/components/portfolio/AssetsTable/AssetsTable.vue";

// 25 Tokens with strictly descending tokenValue, so the default order is the
// list order and an ascending Value sort is the reverse.
const SYMBOLS: [string, string][] = [
  ["ETH", "Ethereum"],
  ["WETH", "Wrapped Ether"],
  ["USDC", "USD Coin"],
  ["WBTC", "Wrapped Bitcoin"],
  ["LINK", "Chainlink"],
  ["OP", "Optimism"],
  ["ARB", "Arbitrum"],
  ["POL", "Polygon"],
  ["UNI", "Uniswap"],
  ["AAVE", "Aave"],
  ["DAI", "Dai"],
  ["USDT", "Tether"],
  ["MKR", "Maker"],
  ["CRV", "Curve DAO"],
  ["LDO", "Lido DAO"],
  ["SNX", "Synthetix"],
  ["COMP", "Compound"],
  ["GRT", "The Graph"],
  ["SUSHI", "SushiSwap"],
  ["BAL", "Balancer"],
  ["YFI", "yearn.finance"],
  ["ENS", "Ethereum Name Service"],
  ["RPL", "Rocket Pool"],
  ["PEPE", "Pepe"],
  ["SHIB", "Shiba Inu"],
];

const TOKENS: TokenDto[] = SYMBOLS.map(([symbol, name], i) => ({
  network: "eth-mainnet",
  tokenAddress: `0x${(i + 1).toString(16).padStart(40, "0")}`,
  tokenBalance: 10,
  tokenMetadata: { symbol, decimals: 18, name, logo: null },
  tokenPrice: 50 - i,
  tokenValue: 500 - i * 10,
  percentage: 4,
}));

const PAGE_1 = ["ETH", "WETH", "USDC", "WBTC", "LINK", "OP", "ARB", "POL", "UNI", "AAVE"];
const PAGE_2 = ["DAI", "USDT", "MKR", "CRV", "LDO", "SNX", "COMP", "GRT", "SUSHI", "BAL"];
const ASC_PAGE_1 = ["SHIB", "PEPE", "RPL", "ENS", "YFI", "BAL", "SUSHI", "GRT", "COMP", "SNX"];

const flush = flushPromises;
// Past the component's 300 ms search debounce.
const afterDebounce = () => vi.advanceTimersByTimeAsync(350);

function shownSymbols(wrapper: VueWrapper): string[] {
  return wrapper.findAll('[data-testid="symbol"]').map(cell => cell.text());
}

function highlightedPage(wrapper: VueWrapper): string | undefined {
  return wrapper.find('[aria-current="page"]').exists()
    ? wrapper.find('[aria-current="page"]').attributes("aria-label")
    : undefined;
}

async function clickPage(wrapper: VueWrapper, n: number) {
  await wrapper.find(`[aria-label="Page ${n}"]`).trigger("click");
  await flush();
}

async function search(wrapper: VueWrapper, value: string) {
  await wrapper.find('input[placeholder="Search tokens..."]').setValue(value);
  await afterDebounce();
  await flush();
}

// With real cells each test mounts 1,000 to 2,000 more components, and on a busy
// machine that takes longer than Vitest's 5 s timeout.
const stubs = {
  PortfolioAssetsTableToken: {
    props: ["tokenMetadata"],
    template: '<span data-testid="symbol">{{ tokenMetadata.symbol }}</span>',
  },
  UTooltip: true,
};

async function mountTable() {
  const wrapper = await mountSuspended(AssetsTable, {
    props: { tokens: TOKENS, isLoading: false },
    global: { stubs },
  });
  await flush();
  return wrapper;
}

describe("AssetsTable pagination (issue #41)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("highlights page 1 after a search is cleared from page 2", async () => {
    const wrapper = await mountTable();
    await clickPage(wrapper, 2);
    expect(shownSymbols(wrapper)).toEqual(PAGE_2);

    await search(wrapper, "Uni");
    await search(wrapper, "");

    expect(shownSymbols(wrapper)).toEqual(PAGE_1);
    expect(highlightedPage(wrapper)).toBe("Page 1");
  });

  it("shows page 2 when 2 is clicked after a search is cleared from page 2", async () => {
    const wrapper = await mountTable();
    await clickPage(wrapper, 2);
    await search(wrapper, "Uni");
    await search(wrapper, "");

    await clickPage(wrapper, 2);

    expect(shownSymbols(wrapper)).toEqual(PAGE_2);
    expect(highlightedPage(wrapper)).toBe("Page 2");
  });

  it("highlights page 1 after sorting by Value from page 2", async () => {
    const wrapper = await mountTable();
    await clickPage(wrapper, 2);

    const valueHeader = wrapper.findAll("thead button").find(b => b.text() === "Value");
    if (!valueHeader) throw new Error("Value header not found");
    await valueHeader.trigger("click");
    await flush();

    expect(shownSymbols(wrapper)).toEqual(ASC_PAGE_1);
    expect(highlightedPage(wrapper)).toBe("Page 1");
  });

  it("highlights page 1 when a search from page 2 fits on one page", async () => {
    const wrapper = await mountTable();
    await clickPage(wrapper, 2);

    await search(wrapper, "Uni");

    expect(shownSymbols(wrapper)).toEqual(["UNI"]);
    expect(highlightedPage(wrapper)).toBe("Page 1");
  });
});
