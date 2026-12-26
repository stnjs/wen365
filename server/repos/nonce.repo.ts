/**
 * Repository for spent sign-in nonces, the `spent_nonces` table.
 *
 * A nonce is spent once it has signed a Wallet in. The record must outlive the
 * nonce's own expiry, since until then its cookie still passes every other check.
 */
export interface NonceRepo {
  /**
   * Records `nonce` as spent until `expiresAt`. Answers `false` when it was
   * already spent, also when another request spends it at the same moment.
   */
  spend(nonce: string, expiresAt: Date): Promise<boolean>;
}
