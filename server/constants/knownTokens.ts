// Written by `pnpm known-tokens` from CoinGecko's top 250 coins by market value.
// Rerun it to refresh the list and review the diff; never edit it by hand.
import type { NetworkId } from "#shared/config/networks";

export interface KnownToken {
  coingeckoId: string;
  symbol: string;
  /** Lowercase contract Address on each supported Network CoinGecko links. */
  contracts: Partial<Record<NetworkId, string>>;
}

export const KNOWN_TOKENS: readonly KnownToken[] = [
  {
    coingeckoId: "aave",
    symbol: "AAVE",
    contracts: {
      "eth-mainnet": "0x7fc66500c84a76ad7e9c93437bfc5ac33e2ddae9",
      "base-mainnet": "0x63706e401c06ac8513145b7687a14804d17f814b",
      "arb-mainnet": "0xba5ddd1f9d7f570dc94a51479a000e3bce967196",
      "opt-mainnet": "0x76fb31fb4af56892a25e32cfc43de717950c9278",
      "matic-mainnet": "0xd6df932a45c0f255f85145f286ea0b292b21c90b",
    },
  },
  {
    coingeckoId: "agora-dollar",
    symbol: "AUSD",
    contracts: {
      "eth-mainnet": "0x00000000efe302beaa2b3e6e1b18d08d69a9012a",
      "base-mainnet": "0x00000000efe302beaa2b3e6e1b18d08d69a9012a",
      "arb-mainnet": "0x00000000efe302beaa2b3e6e1b18d08d69a9012a",
      "matic-mainnet": "0x00000000efe302beaa2b3e6e1b18d08d69a9012a",
    },
  },
  {
    coingeckoId: "allunity-chf",
    symbol: "CHFAU",
    contracts: {
      "eth-mainnet": "0xbd4dfc058eb95b8de5ceaf39966a1a70f5556f78",
      "base-mainnet": "0xbd4dfc058eb95b8de5ceaf39966a1a70f5556f78",
      "matic-mainnet": "0xbd4dfc058eb95b8de5ceaf39966a1a70f5556f78",
    },
  },
  {
    coingeckoId: "apxusd",
    symbol: "APXUSD",
    contracts: {
      "eth-mainnet": "0x98a878b1cd98131b271883b390f68d2c90674665",
      "base-mainnet": "0xd993935e13851dd7517af10687ec7e5022127228",
    },
  },
  {
    coingeckoId: "apyusd",
    symbol: "APYUSD",
    contracts: {
      "eth-mainnet": "0x38eeb52f0771140d10c4e9a9a72349a329fe8a6a",
      "base-mainnet": "0x2c271ddf484ac0386d216eb7eb9ff02d4dc0f6aa",
    },
  },
  {
    coingeckoId: "arbitrum",
    symbol: "ARB",
    contracts: {
      "eth-mainnet": "0xb50721bcf8d664c30412cfbc6cf7a15145234ad1",
      "arb-mainnet": "0x912ce59144191c1204e64559fe8253a0e49e6548",
    },
  },
  {
    coingeckoId: "basic-attention-token",
    symbol: "BAT",
    contracts: {
      "eth-mainnet": "0x0d8775f648430679a709e98d2b0cb6250d2887ef",
      "matic-mainnet": "0x3cef98bb43d732e2f285ee605a8158cde967d219",
    },
  },
  {
    coingeckoId: "beam-2",
    symbol: "BEAM",
    contracts: {
      "eth-mainnet": "0x62d0a8458ed7719fdaf978fe5929c6d342b0bfce",
      "base-mainnet": "0x2a66d51407b84b82b5aff3dec4d49f72cbcd322a",
    },
  },
  {
    coingeckoId: "bedrock-token",
    symbol: "BR",
    contracts: {
      "eth-mainnet": "0x9b61879e91a0b1322f3d61c23aaf936231882096",
      "base-mainnet": "0xd6122ddada244913521f3d62006eaf756c157660",
    },
  },
  {
    coingeckoId: "blackrock-usd-institutional-digital-liquidity-fund",
    symbol: "BUIDL",
    contracts: {
      "eth-mainnet": "0x7712c34205737192402172409a8f7ccef8aa2aec",
      "arb-mainnet": "0xa6525ae43edcd03dc08e775774dcabd3bb925872",
      "opt-mainnet": "0xa1cdab15bba75a80df4089cafba013e376957cf5",
      "matic-mainnet": "0x2893ef551b6dd69f661ac00f11d93e5dc5dc0e99",
    },
  },
  {
    coingeckoId: "bonk",
    symbol: "BONK",
    contracts: {
      "eth-mainnet": "0x1151cb3d861920e07a38e03eead12c32178567f6",
      "arb-mainnet": "0x09199d9a5f4448d0848e4395d065e1ad9c4a1f74",
      "matic-mainnet": "0xe5b49820e5a1063f6f4ddf851327b5e8b2301048",
    },
  },
  {
    coingeckoId: "chain-2",
    symbol: "XCN",
    contracts: {
      "eth-mainnet": "0xa2cd3d43c775978a96bdbf12d733d5a1ed94fb18",
      "base-mainnet": "0x9c632e6aaa3ea73f91554f8a3cb2ed2f29605e0c",
    },
  },
  {
    coingeckoId: "chainlink",
    symbol: "LINK",
    contracts: {
      "eth-mainnet": "0x514910771af9ca656af840dff83e8264ecf986ca",
      "base-mainnet": "0x88fb150bdc53a65fe94dea0c9ba0a6daf8c6e196",
      "arb-mainnet": "0xf97f4df75117a78c1a5a0dbb814af92458539fb4",
      "opt-mainnet": "0x350a791bfc2c21f9ed5d10980dad2e2638ffa7f6",
      "matic-mainnet": "0x53e0bca35ec356bd5dddfebbd1fc0fd03fabad39",
    },
  },
  {
    coingeckoId: "circle-xstock",
    symbol: "CRCLX",
    contracts: {
      "eth-mainnet": "0xfebded1b0986a8ee107f5ab1a1c5a813491deceb",
      "arb-mainnet": "0xfebded1b0986a8ee107f5ab1a1c5a813491deceb",
    },
  },
  {
    coingeckoId: "compound-governance-token",
    symbol: "COMP",
    contracts: {
      "eth-mainnet": "0xc00e94cb662c3520282e6f5717214004a7f26888",
      "base-mainnet": "0x9e1028f5f1d5ede59748ffcee5532509976840e0",
      "arb-mainnet": "0x354a6da3fcde098f8389cad84b0182725c6c91de",
      "matic-mainnet": "0x8505b9d2254a7ae468c0e9dd10ccea3a837aef5c",
    },
  },
  {
    coingeckoId: "crvusd",
    symbol: "CRVUSD",
    contracts: {
      "eth-mainnet": "0xf939e0a03fb07f59a73314e73794be0e57ac1b4e",
      "base-mainnet": "0x417ac0e078398c154edfadd9ef675d30be60af93",
      "arb-mainnet": "0x498bf2b1e120fed3ad3d42ea2165e9b73f99c1e5",
      "opt-mainnet": "0xc52d7f23a2e460248db6ee192cb23dd12bddcbf6",
      "matic-mainnet": "0xc4ce1d6f5d98d65ee25cf85e9f2e9dcfee6cb5d6",
    },
  },
  {
    coingeckoId: "curve-dao-token",
    symbol: "CRV",
    contracts: {
      "eth-mainnet": "0xd533a949740bb3306d119cc777fa900ba034cd52",
      "base-mainnet": "0x8ee73c484a26e0a5df2ee2a4960b789967dd0415",
      "arb-mainnet": "0x11cdb42b0eb46d95f990bedd4695a6e3fa034978",
      "opt-mainnet": "0x0994206dfe8de6ec6920ff4d779b0d950605fb53",
      "matic-mainnet": "0x172370d5cd63279efa6d502dab29171933a610af",
    },
  },
  {
    coingeckoId: "decentraland",
    symbol: "MANA",
    contracts: {
      "eth-mainnet": "0x0f5d2fb29fb7d3cfee444a200298f468908cc942",
      "matic-mainnet": "0xa1c57f48f0deb89f569dfbe6e2b7f46d33606fd4",
    },
  },
  {
    coingeckoId: "derive",
    symbol: "DRV",
    contracts: {
      "eth-mainnet": "0xb1d1eae60eea9525032a6dcb4c1ce336a1de71be",
      "base-mainnet": "0x9d0e8f5b25384c7310cb8c6ae32c8fbeb645d083",
      "arb-mainnet": "0x77b7787a09818502305c95d68a2571f090abb135",
      "opt-mainnet": "0x33800de7e817a70a694f31476313a7c572bba100",
    },
  },
  {
    coingeckoId: "eigenlayer",
    symbol: "EIGEN",
    contracts: {
      "eth-mainnet": "0xec53bf9167f50cdeb3ae105f56099aaab9061f83",
      "base-mainnet": "0x2081ab0d9ec9e4303234ab26d86b20b3367946ee",
    },
  },
  {
    coingeckoId: "ethena",
    symbol: "ENA",
    contracts: {
      "eth-mainnet": "0x57e114b691db790c35207b2e685d4a43181e6061",
      "base-mainnet": "0x58538e6a46e07434d7e7375bc268d3cb839c0133",
      "arb-mainnet": "0x58538e6a46e07434d7e7375bc268d3cb839c0133",
      "opt-mainnet": "0x58538e6a46e07434d7e7375bc268d3cb839c0133",
    },
  },
  {
    coingeckoId: "ethena-usde",
    symbol: "USDE",
    contracts: {
      "eth-mainnet": "0x4c9edd5852cd905f086c759e8383e09bff1e68b3",
      "base-mainnet": "0x5d3a1ff2b6bab83b63cd9ad0787074081a52ef34",
      "arb-mainnet": "0x5d3a1ff2b6bab83b63cd9ad0787074081a52ef34",
      "opt-mainnet": "0x5d3a1ff2b6bab83b63cd9ad0787074081a52ef34",
    },
  },
  {
    coingeckoId: "ether-fi",
    symbol: "ETHFI",
    contracts: {
      "eth-mainnet": "0xfe0c30065b384f05761f15d0cc899d4f9f9cc0eb",
      "base-mainnet": "0x6c240dda6b5c336df09a4d011139beaaa1ea2aa2",
      "arb-mainnet": "0x7189fb5b6504bbff6a852b13b7b82a3c118fdc27",
    },
  },
  {
    coingeckoId: "euro-coin",
    symbol: "EURC",
    contracts: {
      "eth-mainnet": "0x1abaea1f7c830bd89acc67ec4af516284b1bc33c",
      "base-mainnet": "0x60a3e35cc302bfa44cb288bc5a4f316fdb1adb42",
      "opt-mainnet": "0xdcb612005417dc906ff72c87df732e5a90d49e11",
    },
  },
  {
    coingeckoId: "eutbl",
    symbol: "EUTBL",
    contracts: {
      "eth-mainnet": "0xa0769f7a8fc65e47de93797b4e21c073c117fc80",
      "base-mainnet": "0xa0769f7a8fc65e47de93797b4e21c073c117fc80",
      "arb-mainnet": "0xcbeb19549054cc0a6257a77736fc78c367216ce7",
      "matic-mainnet": "0xa0769f7a8fc65e47de93797b4e21c073c117fc80",
    },
  },
  {
    coingeckoId: "first-digital-usd",
    symbol: "FDUSD",
    contracts: {
      "eth-mainnet": "0xc5f0f7b66764f6ec8c8dff7ba683102295e16409",
      "arb-mainnet": "0x93c9932e4afa59201f0b5e63f7d816516f1669fe",
    },
  },
  {
    coingeckoId: "frax",
    symbol: "FRAX",
    contracts: {
      "eth-mainnet": "0x853d955acef822db058eb8505911ed77f175b99e",
      "arb-mainnet": "0x17fc002b466eec40dae837fc4be5c67993ddbd6f",
      "opt-mainnet": "0x2e3d870790dc77a83dd1d18184acc7439a53f475",
      "matic-mainnet": "0x45c32fa6df82ead1e2ef74d17b76547eddfaff89",
    },
  },
  {
    coingeckoId: "gho",
    symbol: "GHO",
    contracts: {
      "eth-mainnet": "0x40d16fc0246ad3160ccc09b8d0d3a2cd28ae6c2f",
      "base-mainnet": "0x6bb7a212910682dcfdbd5bcbb3e28fb4e8da10ee",
      "arb-mainnet": "0x7dff72693f6a4149b17e7c6314655f6a9f7c8b33",
    },
  },
  {
    coingeckoId: "global-dollar",
    symbol: "USDG",
    contracts: {
      "eth-mainnet": "0xe343167631d89b6ffc58b88d6b7fb0228795491d",
      "arb-mainnet": "0x004b506865409877c9fa29bfb1eba929984b9bbc",
    },
  },
  {
    coingeckoId: "gnosis",
    symbol: "GNO",
    contracts: {
      "eth-mainnet": "0x6810e776880c02933d47db1b9fc05908e5386b96",
      "arb-mainnet": "0xa0b862f60edef4452f25b4160f177db44deb6cf1",
    },
  },
  {
    coingeckoId: "impossible-cloud-network-token",
    symbol: "ICNT",
    contracts: {
      "eth-mainnet": "0xe5e0b73380181273abcfd88695f52c4d0c825661",
      "base-mainnet": "0xe0cd4cacddcbf4f36e845407ce53e87717b6601d",
    },
  },
  {
    coingeckoId: "instadapp",
    symbol: "FLUID",
    contracts: {
      "eth-mainnet": "0x6f40d4a6237c257fff2db00fa0510deeecd303eb",
      "base-mainnet": "0x61e030a56d33e8260fdd81f03b162a79fe3449cd",
      "arb-mainnet": "0x61e030a56d33e8260fdd81f03b162a79fe3449cd",
      "matic-mainnet": "0xf50d05a1402d0adafa880d36050736f9f6ee7dee",
    },
  },
  {
    coingeckoId: "internet-computer",
    symbol: "ICP",
    contracts: {
      "eth-mainnet": "0x00f3c42833c3170159af4e92dbb451fb3f708917",
      "base-mainnet": "0x00f3c42833c3170159af4e92dbb451fb3f708917",
    },
  },
  {
    coingeckoId: "janus-henderson-anemoy-aaa-clo-fund",
    symbol: "JAAA",
    contracts: {
      "eth-mainnet": "0x5a0f93d040de44e78f251b03c43be9cf317dcf64",
      "base-mainnet": "0x5a0f93d040de44e78f251b03c43be9cf317dcf64",
    },
  },
  {
    coingeckoId: "layerzero",
    symbol: "ZRO",
    contracts: {
      "eth-mainnet": "0x6985884c4392d348587b19cb9eaaf157f13271cd",
      "base-mainnet": "0x6985884c4392d348587b19cb9eaaf157f13271cd",
      "arb-mainnet": "0x6985884c4392d348587b19cb9eaaf157f13271cd",
      "opt-mainnet": "0x6985884c4392d348587b19cb9eaaf157f13271cd",
      "matic-mainnet": "0x6985884c4392d348587b19cb9eaaf157f13271cd",
    },
  },
  {
    coingeckoId: "lido-dao",
    symbol: "LDO",
    contracts: {
      "eth-mainnet": "0x5a98fcbea516cf06857215779fd812ca3bef1b32",
      "arb-mainnet": "0x13ad51ed4f1b7e9dc168d8a00cb3f4ddd85efa60",
      "opt-mainnet": "0xfdb794692724153d1488ccdbe0c56c252596735f",
      "matic-mainnet": "0xc3c7d422809852031b44ab29eec9f1eff2a58756",
    },
  },
  {
    coingeckoId: "microstrategy-xstock",
    symbol: "MSTRX",
    contracts: {
      "eth-mainnet": "0xae2f842ef90c0d5213259ab82639d5bbf649b08e",
      "arb-mainnet": "0xae2f842ef90c0d5213259ab82639d5bbf649b08e",
    },
  },
  {
    coingeckoId: "midas-fasanara-global-open",
    symbol: "MGLO",
    contracts: {
      "eth-mainnet": "0x1dd91a111606382b77a917633ed90feaf25e0f76",
      "base-mainnet": "0xfcc9cc1209651ed8867332d6f664cf82743a2584",
      "opt-mainnet": "0x1eaf7cceaa5dc6d605760718722fbcc58579b3ff",
    },
  },
  {
    coingeckoId: "morpho",
    symbol: "MORPHO",
    contracts: {
      "eth-mainnet": "0x58d97b57bb95320f9a05dc918aef65434969c2b2",
      "base-mainnet": "0xbaa5cc21fd487b8fcc2f632f3f4e8d37262a0842",
      "arb-mainnet": "0x40bd670a58238e6e230c430bbb5ce6ec0d40df48",
    },
  },
  {
    coingeckoId: "nexo",
    symbol: "NEXO",
    contracts: {
      "eth-mainnet": "0xb62132e35a6c13ee1ee0f84dc5d40bad8d815206",
      "matic-mainnet": "0x41b3966b4ff7b427969ddf5da3627d6aeae9a48e",
    },
  },
  {
    coingeckoId: "nvidia-xstock",
    symbol: "NVDAX",
    contracts: {
      "eth-mainnet": "0xc845b2894dbddd03858fd2d643b4ef725fe0849d",
      "arb-mainnet": "0xc845b2894dbddd03858fd2d643b4ef725fe0849d",
    },
  },
  {
    coingeckoId: "olympus",
    symbol: "OHM",
    contracts: {
      "eth-mainnet": "0x64aa3364f17a4d01c6f1751fd97c2bd3d7e7f1d5",
      "base-mainnet": "0x060cb087a9730e13aa191f31a6d86bff8dfcdcc0",
      "arb-mainnet": "0xf0cb2dc0db5e6c66b9a70ac27b06b878da017028",
      "opt-mainnet": "0x060cb087a9730e13aa191f31a6d86bff8dfcdcc0",
    },
  },
  {
    coingeckoId: "ondo-us-dollar-yield",
    symbol: "USDY",
    contracts: {
      "eth-mainnet": "0x96f6ef951840721adbf46ac996b59e0235cb985c",
      "arb-mainnet": "0x35e050d3c0ec2d29d269a8ecea763a183bdf9a9d",
    },
  },
  {
    coingeckoId: "open-usd",
    symbol: "OUSD",
    contracts: {
      "eth-mainnet": "0x9f6f3991d525015a6f8caf062c83b62fd3ac4436",
      "base-mainnet": "0xb2000000000000000000002feb517dfec7415344",
    },
  },
  {
    coingeckoId: "origintrail",
    symbol: "TRAC",
    contracts: {
      "eth-mainnet": "0xaa7a9ca87d3694b5755f213b5d04094b8d0f0a6f",
      "base-mainnet": "0xa81a52b4dda010896cdd386c7fbdc5cdc835ba23",
    },
  },
  {
    coingeckoId: "ousg",
    symbol: "OUSG",
    contracts: {
      "eth-mainnet": "0x1b19c19393e2d034d8ff31ff34c81252fcbbee92",
      "matic-mainnet": "0xba11c5effa33c4d6f8f593cfa394241cfe925811",
    },
  },
  {
    coingeckoId: "pancakeswap-token",
    symbol: "CAKE",
    contracts: {
      "eth-mainnet": "0x152649ea73beab28c5b49b26eb48f7ead6d4c898",
      "base-mainnet": "0x3055913c90fcc1a6ce9a358911721eeb942013a1",
      "arb-mainnet": "0x1b896893dfc86bb67cf57767298b9073d2c1ba2c",
    },
  },
  {
    coingeckoId: "pax-gold",
    symbol: "PAXG",
    contracts: {
      "eth-mainnet": "0x45804880de22913dafe09f4980848ece6ecbaf78",
      "base-mainnet": "0xe904aea5e1b110c9174728fa2effc8aed19e98ef",
    },
  },
  {
    coingeckoId: "paypal-usd",
    symbol: "PYUSD",
    contracts: {
      "eth-mainnet": "0x6c3ea9036406852006290770bedfcaba0e23a0e8",
      "arb-mainnet": "0x46850ad61c2b7d64d08c9c754f45254596696984",
      "matic-mainnet": "0x99af3eea856556646c98c8b9b2548fe815240750",
    },
  },
  {
    coingeckoId: "pendle",
    symbol: "PENDLE",
    contracts: {
      "eth-mainnet": "0x808507121b80c02388fad14726482e061b8da827",
      "base-mainnet": "0xa99f6e6785da0f5d6fb42495fe424bce029eeb3e",
      "arb-mainnet": "0x0c880f6761f1af8d9aa9c466984b80dab9a8c9e8",
      "opt-mainnet": "0xbc7b1ff1c6989f006a1185318ed4e7b5796e66e1",
    },
  },
  {
    coingeckoId: "pepe",
    symbol: "PEPE",
    contracts: {
      "eth-mainnet": "0x6982508145454ce325ddbe47a25d4ec3d2311933",
      "arb-mainnet": "0x25d887ce7a35172c62febfd67a1856f20faebb00",
    },
  },
  {
    coingeckoId: "polygon-ecosystem-token",
    symbol: "POL",
    contracts: {
      "eth-mainnet": "0x455e53cbb86018ac2b8092fdcd39d8444affc3f6",
      "matic-mainnet": "0x0000000000000000000000000000000000001010",
    },
  },
  {
    coingeckoId: "re-protocol-reusd",
    symbol: "REUSD",
    contracts: {
      "eth-mainnet": "0x5086bf358635b81d8c47c66d1c8b9e567db70c72",
      "base-mainnet": "0x7d214438d0f27afccc23b3d1e1a53906ace5cfea",
      "arb-mainnet": "0x76ce01f0ef25aa66cc5f1e546a005e4a63b25609",
    },
  },
  {
    coingeckoId: "ripple-usd",
    symbol: "RLUSD",
    contracts: {
      "eth-mainnet": "0x8292bb45bf1ee4d140127049757c2e0ff06317ed",
      "base-mainnet": "0x8d58c0c60b8d6b88fa98b291a646db34d0f98258",
      "opt-mainnet": "0x8d58c0c60b8d6b88fa98b291a646db34d0f98258",
    },
  },
  {
    coingeckoId: "safo",
    symbol: "SAFO",
    contracts: {
      "eth-mainnet": "0xcbade7d9bdee88411cb6cbcbb29952b742036992",
      "base-mainnet": "0x0bb754d8940e283d9ff6855ab5dafbc14165c059",
      "arb-mainnet": "0x0c709396739b9cfb72bcea6ac691ce0ddf66479c",
      "matic-mainnet": "0x6f64f47f95cf656f21b40e14798f6b49f80b3dc5",
    },
  },
  {
    coingeckoId: "spiko-amundi-overnight-swap-fund-eur",
    symbol: "EURSAFO",
    contracts: {
      "eth-mainnet": "0x0990b149e915cb08e2143a5c6f669c907eddc8b0",
      "base-mainnet": "0xd879846cbe20751bde8a9342a3cca00a3e56ca47",
      "arb-mainnet": "0x1412632f2b89e87bfa20c1318a43ced25f1d7b76",
      "matic-mainnet": "0x272ea767712cc4839f4a27ee35eb73116158c8a2",
    },
  },
  {
    coingeckoId: "spiko-us-t-bills-money-market-fund",
    symbol: "USTBL",
    contracts: {
      "eth-mainnet": "0xe4880249745eac5f1ed9d8f7df844792d560e750",
      "base-mainnet": "0xe4880249745eac5f1ed9d8f7df844792d560e750",
      "arb-mainnet": "0x021289588cd81dc1ac87ea91e91607eef68303f5",
      "matic-mainnet": "0xe4880249745eac5f1ed9d8f7df844792d560e750",
    },
  },
  {
    coingeckoId: "spx6900",
    symbol: "SPX",
    contracts: {
      "eth-mainnet": "0xe0f63a424a4439cbe457d80e4f4b51ad25b2c56c",
      "base-mainnet": "0x50da645f148798f68ef2d7db7c1cb22a6819bb2c",
    },
  },
  {
    coingeckoId: "the-graph",
    symbol: "GRT",
    contracts: {
      "eth-mainnet": "0xc944e90c64b2c07662a292be6244bdf05cda44a7",
      "arb-mainnet": "0x9623063377ad1b27544c965ccd7342f7ea7e88c7",
      "matic-mainnet": "0x5fe2b58c013d7601147dcdd68c143a77499f5531",
    },
  },
  {
    coingeckoId: "theo-short-duration-us-treasury-fund",
    symbol: "THBILL",
    contracts: {
      "eth-mainnet": "0x5fa487bca6158c64046b2813623e20755091da0b",
      "base-mainnet": "0xfdd22ce6d1f66bc0ec89b20bf16ccb6670f55a5a",
      "arb-mainnet": "0xfdd22ce6d1f66bc0ec89b20bf16ccb6670f55a5a",
    },
  },
  {
    coingeckoId: "uniswap",
    symbol: "UNI",
    contracts: {
      "eth-mainnet": "0x1f9840a85d5af5bf1d1762f925bdaddc4201f984",
      "base-mainnet": "0xc3de830ea07524a0761646a6a4e4be0e114a3c83",
      "arb-mainnet": "0xfa7f8980b0f1e64a2062791cc3b0871572f1f7f0",
      "opt-mainnet": "0x6fd9d7ad17242c41f7131d257212c54a0e816691",
      "matic-mainnet": "0x06e8bde95be4ce5cb1134bd47ad18a79ffb35822",
    },
  },
  {
    coingeckoId: "unity-usd",
    symbol: "UUSD",
    contracts: {
      "eth-mainnet": "0x61a10e8556bed032ea176330e7f17d6a12a10000",
      "base-mainnet": "0x61a10e8556bed032ea176330e7f17d6a12a10000",
    },
  },
  {
    coingeckoId: "usd-coin",
    symbol: "USDC",
    contracts: {
      "eth-mainnet": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
      "base-mainnet": "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
      "arb-mainnet": "0xaf88d065e77c8cc2239327c5edb3a432268e5831",
      "opt-mainnet": "0x0b2c639c533813f4aa9d7837caf62653d097ff85",
      "matic-mainnet": "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359",
    },
  },
  {
    coingeckoId: "usds",
    symbol: "USDS",
    contracts: {
      "eth-mainnet": "0xdc035d45d973e3ec169d2276ddab16f1e407384f",
      "base-mainnet": "0x820c137fa70c8691f0e44dc420a5e53c168921dc",
      "arb-mainnet": "0x6491c05a82219b8d1479057361ff1654749b876b",
    },
  },
  {
    coingeckoId: "usual-usd",
    symbol: "USD0",
    contracts: {
      "eth-mainnet": "0x73a15fed60bf67631dc6cd7bc5b6e8da8190acf5",
      "base-mainnet": "0x758a3e0b1f842c9306b783f8a4078c6c8c03a270",
      "arb-mainnet": "0x35f1c5cb7fb977e669fd244c567da99d8a3a6850",
    },
  },
  {
    coingeckoId: "virtual-protocol",
    symbol: "VIRTUAL",
    contracts: {
      "eth-mainnet": "0x44ff8620b8ca30902395a7bd3f2407e1a091bf73",
      "base-mainnet": "0x0b3e328455c4059eeb9e3f84b5543f74e24e7e1b",
    },
  },
  {
    coingeckoId: "vision-3",
    symbol: "VSN",
    contracts: {
      "eth-mainnet": "0x699ccf919c1dfdfa4c374292f42cadc9899bf753",
      "arb-mainnet": "0x6fbbbd8bfb1cd3986b1d05e7861a0f62f87db74b",
    },
  },
  {
    coingeckoId: "worldcoin-wld",
    symbol: "WLD",
    contracts: {
      "eth-mainnet": "0x163f8c2467924be0ae7b5347228cabf260318753",
      "opt-mainnet": "0xdc6ff44d5d932cbd77b52e5612ba0529dc6226f1",
    },
  },
];
