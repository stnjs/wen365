import { useQuery } from "@tanstack/vue-query";
import { buildDemoLots } from "~/utils/demoLots";

// Each read replays the whole transfer history (about 11 Alchemy calls), so the
// card and the page share one answer for ten minutes; Lot dates move by days.
const LOTS_STALE_MS = 10 * 60 * 1000;

/** The HTTP status of a failed read, or null when no answer came back. */
export function lotsErrorStatus(error: unknown): number | null {
  if (!error || typeof error !== "object") return null;
  const { statusCode, response } = error as { statusCode?: number; response?: Response };
  return statusCode ?? response?.status ?? null;
}

// The endpoint lets one IP address read it 10 times a minute (ADR-0007). A 4xx
// answer, 429 included, fails the same way on a retry and would spend that
// allowance; a 5xx or a lost connection may pass, so it gets one more try.
function retryOnce(failureCount: number, error: unknown): boolean {
  const status = lotsErrorStatus(error);
  if (status !== null && status >= 400 && status < 500) return false;
  return failureCount < 1;
}

export const useLots = (
  address: MaybeRef<string | null | undefined>,
  options: { demo?: MaybeRef<boolean> } = {},
) => {
  const walletAddress = computed<string>(() => unref(address) ?? "");
  const isDemo = computed<boolean>(() => unref(options.demo) ?? false);
  const { user } = useUserSession();

  const query = useQuery<LotsDto>({
    queryKey: ["lots", isDemo, walletAddress],
    queryFn: () => {
      if (isDemo.value) return Promise.resolve(buildDemoLots());
      // A plain string URL: matching a template-literal URL against Nitro's typed
      // routes exceeds TypeScript's comparison depth (TS2321) as routes grow.
      const url: string = `/api/portfolio/${walletAddress.value}/lots`;
      // $fetch (ofetch) retries a GET once by itself on a 429, a 5xx or a lost
      // connection, which would double every read retryOnce allows; the query's
      // rule is the only one.
      return $fetch<LotsDto>(url, { retry: false });
    },
    enabled: computed<boolean>(() => isDemo.value || !!walletAddress.value),
    staleTime: LOTS_STALE_MS,
    retry: retryOnce,
  });

  // AppKit's sign-in refreshes the Session state when it succeeds; a read
  // refused for want of a Session then has a Session to try with.
  watch(user, () => {
    const status = lotsErrorStatus(query.error.value);
    if (status === 401 || status === 403) void query.refetch();
  });

  return query;
};
