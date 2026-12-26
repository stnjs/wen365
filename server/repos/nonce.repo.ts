/**
 * Spent sign-in nonces, the `spent_nonces` table. A record must last until its
 * nonce expires, since until then the nonce's cookie passes every other check.
 */
export interface NonceRepo {
  /**
   * Records `nonce` as spent until `expiresAt`. Answers `false` when it was
   * already spent, also when another request spends it at the same moment.
   */
  spend(nonce: string, expiresAt: Date): Promise<boolean>;
}
