import { useQuery } from "@tanstack/vue-query";
import { buildDemoLots } from "~/utils/demoLots";

// Each load replays the whole transfer history (about 11 Alchemy calls), so
// keep the answer for ten minutes; Lot dates move by days, not minutes.
const LOTS_STALE_MS = 10 * 60 * 1000;

export const useLots = (
  address: MaybeRef<string | null | undefined>,
  options: { demo?: MaybeRef<boolean> } = {},
) => {
  const walletAddress = computed<string>(() => unref(address) ?? "");
  const isDemo = computed<boolean>(() => unref(options.demo) ?? false);

  const query = useQuery<LotsDto>({
    queryKey: ["lots", isDemo, walletAddress],
    queryFn: () => {
      if (isDemo.value) return Promise.resolve(buildDemoLots());
      // A plain string URL: matching a template-literal URL against Nitro's typed
      // routes exceeds TypeScript's comparison depth (TS2321) as routes grow.
      const url: string = `/api/holdings/${walletAddress.value}`;
      return $fetch<LotsDto>(url);
    },
    enabled: computed<boolean>(() => isDemo.value || !!walletAddress.value),
    staleTime: LOTS_STALE_MS,
  });

  // $fetch rejects with the response's status on `statusCode`.
  const isUnauthorized = computed<boolean>(
    () => (query.error.value as { statusCode?: number } | null)?.statusCode === 401,
  );

  return { ...query, isUnauthorized };
};
