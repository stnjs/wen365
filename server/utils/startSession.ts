import type { H3Event } from "h3";
import type { User } from "#auth-utils";
import { internal } from "@server/errors";

/**
 * Signs `user` in on a new Session, so its lifetime (`runtimeConfig.session.maxAge`)
 * starts now. h3 counts a Session's age from when its cookie was first sealed,
 * and the app's Session check on a visitor's first page load seals one before
 * any sign-in, so writing the user into that cookie would shorten the Session by
 * the time since. h3 1.15 has no call that starts a new Session within a
 * request: clearing one makes the next read unseal the request's cookie again.
 * Replacing the request's entry in `event.context.sessions`, which h3 reads
 * before the cookie, does. The new Session keeps what the old one held, such as
 * the spent nonce, as `setUserSession` did before, so only its start changes.
 */
export async function startSession(event: H3Event, user: User): Promise<void> {
  const { name } = useRuntimeConfig(event).session;
  if (!name) throw internal("Server configuration error: missing runtimeConfig.session.name");
  const { id: _previousId, ...held } = await getUserSession(event);
  event.context.sessions = {
    ...event.context.sessions,
    [name]: { id: crypto.randomUUID(), createdAt: Date.now(), data: held },
  };
  await setUserSession(event, { user });
}
