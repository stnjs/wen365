import {
  useQueryClient,
  type Query,
  type QueryKey,
  type UseQueryReturnType,
} from "@tanstack/vue-query";

/** The HTTP status of a failed read, or null when no answer came back. */
export function errorStatus(error: unknown): number | null {
  if (!error || typeof error !== "object") return null;
  const { statusCode, response } = error as { statusCode?: number; response?: Response };
  return statusCode ?? response?.status ?? null;
}

/** Whether the server refused a read for want of a Session, or of one for this Address. */
export function isRefused(error: unknown): boolean {
  const status = errorStatus(error);
  return status === 401 || status === 403;
}

// Reads still under way when the Session changed. The mark sits on the query its
// views share, not in one view: a view opened during the read joins it, and the
// view that saw the Session change may close before the refusal.
// It holds how many reads the query had finished at the change, so only the
// read then under way can spend it: one that finished while no view was open
// leaves the count past it, and a later read's refusal earns nothing.
const finishedReadsAtSessionChange = new WeakMap<Query, number>();

const finishedReads = (query: Query): number =>
  query.state.dataUpdateCount + query.state.errorUpdateCount;

/**
 * AppKit's sign-in refreshes the Session state when it succeeds; a read refused
 * for want of a Session then has a Session to try with. A read still under way
 * at that moment went out without it, so its refusal, when it comes, earns the
 * same one more read. One per Session change: a server that keeps refusing gets
 * no loop of reads. None once the Session has ended, as when the wallet switches.
 */
export function useRefetchOnSignIn(
  query: Pick<UseQueryReturnType<unknown, Error>, "error" | "isFetching" | "refetch">,
  queryKey: QueryKey,
): void {
  const { user } = useUserSession();
  const queryClient = useQueryClient();

  const sharedQuery = () => queryClient.getQueryCache().find({ queryKey, exact: true });
  const refetchIfRefused = () => {
    if (user.value && isRefused(query.error.value)) void query.refetch();
  };

  watch(user, () => {
    const shared = sharedQuery();
    if (query.isFetching.value && shared)
      finishedReadsAtSessionChange.set(shared, finishedReads(shared));
    else refetchIfRefused();
  });
  watch(query.isFetching, fetching => {
    const shared = sharedQuery();
    if (fetching || !shared) return;
    const finishedAtChange = finishedReadsAtSessionChange.get(shared);
    if (finishedAtChange === undefined) return;
    finishedReadsAtSessionChange.delete(shared);
    if (finishedReads(shared) === finishedAtChange + 1) refetchIfRefused();
  });
}
