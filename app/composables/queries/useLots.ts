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

// The endpoint's limit counts reads per minute (ADR-0007).
const RATE_LIMIT_WINDOW_S = 60;

/** Seconds a 429 asked to wait; a missing or unreadable `Retry-After` means the limit's whole window. */
export function lotsRetryAfterSeconds(error: unknown): number {
  const header = (error as { response?: Response } | null)?.response?.headers.get("retry-after");
  const seconds = Number(header);
  return header && Number.isFinite(seconds) && seconds >= 0 ? seconds : RATE_LIMIT_WINDOW_S;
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
  const connectedAddress = computed<string>(() => unref(address) ?? "");
  const isDemo = computed<boolean>(() => unref(options.demo) ?? false);
  const { user } = useUserSession();

  const query = useQuery<LotsDto>({
    queryKey: ["lots", isDemo, connectedAddress],
    queryFn: () => {
      if (isDemo.value) return Promise.resolve(buildDemoLots());
      // A plain string URL: matching a template-literal URL against Nitro's typed
      // routes exceeds TypeScript's comparison depth (TS2321) as routes grow.
      const url: string = `/api/portfolio/${connectedAddress.value}/lots`;
      // $fetch (ofetch) retries a GET once by itself on a 408, 409, 425, 429,
      // 500, 502, 503 or 504 answer and a lost connection, on top of retryOnce;
      // the query's rule is the only one.
      return $fetch<LotsDto>(url, { retry: false });
    },
    enabled: computed<boolean>(() => isDemo.value || !!connectedAddress.value),
    staleTime: LOTS_STALE_MS,
    // staleTime alone keeps no answer once neither the card nor the page shows
    // it: TanStack drops an unwatched query after gcTime, five minutes by default.
    gcTime: LOTS_STALE_MS,
    retry: retryOnce,
  });

  // AppKit's sign-in refreshes the Session state when it succeeds; a read
  // refused for want of a Session then has a Session to try with. A read still
  // under way at that moment went out without it, so its refusal, when it
  // comes, earns the same one more read. One per Session change: a server that
  // keeps refusing gets no loop of reads.
  let readOutlivedSessionChange = false;
  const refetchIfRefused = () => {
    const status = lotsErrorStatus(query.error.value);
    if (status === 401 || status === 403) void query.refetch();
  };
  watch(user, () => {
    if (query.isFetching.value) readOutlivedSessionChange = true;
    else refetchIfRefused();
  });
  watch(query.isFetching, fetching => {
    if (fetching || !readOutlivedSessionChange) return;
    readOutlivedSessionChange = false;
    refetchIfRefused();
  });

  return query;
};
