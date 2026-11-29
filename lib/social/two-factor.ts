export const TWO_FACTOR_FRESH_MS = 5 * 60 * 1000;

export type TwoFactorProof = {
  userId: string;
  method: "totp" | "webauthn";
  verifiedAt: Date;
};

export interface TwoFactorVerifier {
  /** A proof from the last five minutes, or null when this user has not verified. */
  freshProof(userId: string, now: Date): Promise<TwoFactorProof | null>;
}

export function proofIsFresh(proof: TwoFactorProof, userId: string, now: Date) {
  if (proof.userId !== userId) return false;
  const age = now.getTime() - proof.verifiedAt.getTime();
  return age >= 0 && age <= TWO_FACTOR_FRESH_MS;
}

/**
 * Fail closed. Registering the superadmin authenticator needs that person's
 * own confirmation, so this build never reports a fresh proof.
 */
export class UnconfiguredTwoFactorVerifier implements TwoFactorVerifier {
  async freshProof(): Promise<null> {
    return null;
  }
}
