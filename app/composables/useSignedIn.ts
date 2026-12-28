/** Whether the Session the client holds is for this Address, which the server asks of every Portfolio read. */
export function useSignedIn(
  address: MaybeRefOrGetter<string | null | undefined>,
): ComputedRef<boolean> {
  const { user } = useUserSession();
  // The Session's Address is lowercase; the wallet's is checksummed.
  return computed<boolean>(
    () => !!user.value && user.value.address.toLowerCase() === toValue(address)?.toLowerCase(),
  );
}
