import { useQuery } from "@tanstack/vue-query";
import { DEMO_PORTFOLIO } from "~/utils/demoData";

export const usePortfolio = (
  address: MaybeRef<string | null | undefined>,
  options: { demo?: MaybeRef<boolean> } = {},
) => {
  const walletAddress = computed<string>(() => unref(address) ?? "");
  const isDemo = computed<boolean>(() => unref(options.demo) ?? false);

  return useQuery<PortfolioDto>({
    queryKey: ["portfolio", isDemo, walletAddress],
    queryFn: () => {
      if (isDemo.value) return Promise.resolve(DEMO_PORTFOLIO);
      // A plain string URL: matching a template-literal URL against Nitro's typed
      // routes exceeds TypeScript's comparison depth (TS2321) as routes grow.
      const url: string = `/api/portfolio/${walletAddress.value}`;
      // ofetch would retry a failed GET once more by itself; TanStack's retry is the only rule.
      return $fetch<PortfolioDto>(url, { retry: false });
    },
    enabled: computed<boolean>(() => isDemo.value || !!walletAddress.value),
  });
};
