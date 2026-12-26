import { useQuery } from "@tanstack/vue-query";
import type { PortfolioHistoryDto } from "#shared/types/PortfolioHistoryDto";
import { buildDemoPortfolioHistory } from "~/utils/demoData";

export interface UsePortfolioHistoryOptions {
  /** Number of days of history to fetch (default: 30, max: 365) */
  days?: MaybeRef<number>;
  demo?: MaybeRef<boolean>;
}

export const usePortfolioHistory = (
  address: MaybeRef<string | null | undefined>,
  options: UsePortfolioHistoryOptions = {},
) => {
  const walletAddress = computed<string>(() => unref(address) ?? "");
  const days = computed<number>(() => unref(options.days) ?? 30);
  const isDemo = computed<boolean>(() => unref(options.demo) ?? false);

  return useQuery<PortfolioHistoryDto>({
    queryKey: ["portfolioHistory", isDemo, walletAddress, days],
    queryFn: () => {
      if (isDemo.value) {
        return Promise.resolve(buildDemoPortfolioHistory(days.value));
      }
      // A plain string URL: matching a template-literal URL against Nitro's typed
      // routes exceeds TypeScript's comparison depth (TS2321) as routes grow.
      const url: string = `/api/portfolio/${walletAddress.value}/history`;
      // ofetch would retry a failed GET once more by itself; TanStack's retry is the only rule.
      return $fetch<PortfolioHistoryDto>(url, { query: { days: days.value }, retry: false });
    },
    enabled: computed<boolean>(() => isDemo.value || !!walletAddress.value),
    staleTime: 5 * 60 * 1000,
  });
};
