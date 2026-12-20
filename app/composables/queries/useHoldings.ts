import { useQuery } from "@tanstack/vue-query";
import { buildDemoHoldings } from "~/utils/demoHoldings";

// Each load replays the whole transfer history (about 11 Alchemy calls), so
// keep the answer for ten minutes; Lot dates move by days, not minutes.
const HOLDINGS_STALE_MS = 10 * 60 * 1000;

export const useHoldings = (
  address: MaybeRef<string | null | undefined>,
  options: { demo?: MaybeRef<boolean> } = {},
) => {
  const walletAddress = computed<string>(() => unref(address) ?? "");
  const isDemo = computed<boolean>(() => unref(options.demo) ?? false);

  return useQuery<HoldingsDto>({
    queryKey: ["holdings", isDemo, walletAddress],
    queryFn: () => {
      if (isDemo.value) return Promise.resolve(buildDemoHoldings());
      // A plain string URL: matching a template-literal URL against Nitro's typed
      // routes exceeds TypeScript's comparison depth (TS2321) as routes grow.
      const url: string = `/api/holdings/${walletAddress.value}`;
      return $fetch<HoldingsDto>(url);
    },
    enabled: computed<boolean>(() => isDemo.value || !!walletAddress.value),
    staleTime: HOLDINGS_STALE_MS,
  });
};
