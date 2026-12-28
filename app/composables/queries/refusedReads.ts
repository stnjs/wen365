import {
  useQueryClient,
  type Query,
  type QueryKey,
  type UseQueryReturnType,
} from "@tanstack/vue-query";
import { useSignedIn } from "~/composables/useSignedIn";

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
 * A query's last failure, until a read succeeds or the Address changes; the query
 * itself forgets it when it reads again without data. A refusal goes sooner: it is
 * null while a read is under way with a Session, which the server can answer.
 */
export function useLastFailure(
  query: Pick<UseQueryReturnType<unknown, Error>, "error" | "isSuccess" | "isFetching">,
  address: MaybeRefOrGetter<string | null | undefined>,
): ComputedRef<Error | null> {
  const signedIn = useSignedIn(address);
  const lastError = shallowRef<Error | null>(null);

  watch(
    [query.error, query.isSuccess],
    ([error, succeeded]) => {
      if (error || succeeded) lastError.value = error;
    },
    { immediate: true },
  );
  watch(
    () => toValue(address),
    () => {
      lastError.value = null;
    },
  );

  return computed<Error | null>(() => {
    const readsWithSession = signedIn.value && query.isFetching.value;
    return readsWithSession && isRefused(lastError.value) ? null : lastError.value;
  });
}

/**
 * AppKit's sign-in refreshes the Session state when it succeeds; a read refused
 * for want of a Session then has a Session to try with. A read still under way
 * at that moment went out without it, so its refusal, when it comes, earns the
 * same one more read. One per sign-in: a server that keeps refusing gets no loop
 * of reads. None once the Session has ended, as when the wallet switches.
 *
 * Nothing tells the client that its Session has expired or that another tab has
 * signed in. The answer to a read does, so one that disagrees with the Session
 * state refreshes it, and the top right offers Connect wallet only when needed.
 */
export function useRefetchOnSignIn(
  query: Pick<UseQueryReturnType<unknown, Error>, "error" | "isSuccess" | "isFetching" | "refetch">,
  queryKey: QueryKey,
  address: MaybeRefOrGetter<string | null | undefined>,
): void {
  const { user, fetch: refreshSession } = useUserSession();
  const signedIn = useSignedIn(address);
  const queryClient = useQueryClient();

  const sharedQuery = () => queryClient.getQueryCache().find({ queryKey, exact: true });
  const refetchIfRefused = () => {
    if (signedIn.value && isRefused(query.error.value)) void query.refetch();
  };

  watch(query.error, error => {
    if (signedIn.value && isRefused(error)) void refreshSession();
  });
  watch(query.isSuccess, succeeded => {
    if (succeeded && !signedIn.value && toValue(address)) void refreshSession();
  });
  // The Session's Address, not the user: each refresh of the Session state brings a
  // new user object, and a read for each would loop while the server refuses. Not
  // signedIn either: it also turns true when the wallet's Address arrives.
  const sessionAddress = () => user.value?.address;
  watch(sessionAddress, () => {
    if (!signedIn.value) return;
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
