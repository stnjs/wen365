import { useQuery } from "@tanstack/vue-query";
import { isRefused, useRefetchOnSignIn } from "~/composables/queries/refusedReads";
import { DEMO_PORTFOLIO } from "~/utils/demoData";

// TanStack's default count, which a retry function replaces.
const MAX_RETRIES = 3;

export const usePortfolio = (
  address: MaybeRef<string | null | undefined>,
  options: { demo?: MaybeRef<boolean> } = {},
) => {
  const walletAddress = computed<string>(() => unref(address) ?? "");
  const isDemo = computed<boolean>(() => unref(options.demo) ?? false);

  const queryKey = ["portfolio", isDemo, walletAddress] as const;

  const query = useQuery<PortfolioDto>({
    queryKey,
    queryFn: () => {
      if (isDemo.value) return Promise.resolve(DEMO_PORTFOLIO);
      // A plain string URL: matching a template-literal URL against Nitro's typed
      // routes exceeds TypeScript's comparison depth (TS2321) as routes grow.
      const url: string = `/api/portfolio/${walletAddress.value}`;
      // ofetch would retry a failed GET once more by itself; TanStack's retry is the only rule.
      return $fetch<PortfolioDto>(url, { retry: false });
    },
    enabled: computed<boolean>(() => isDemo.value || !!walletAddress.value),
    retry: (failureCount, error) => !isRefused(error) && failureCount < MAX_RETRIES,
  });

  useRefetchOnSignIn(query, queryKey, walletAddress);

  return query;
};
