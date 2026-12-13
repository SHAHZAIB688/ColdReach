export type VerifiedStatus = 'VALID' | 'INVALID' | 'RISKY' | 'UNKNOWN';

export interface EmailVerificationOutput {
  status: VerifiedStatus;
  provider: string;
  syntaxValid: boolean;
  domainValid: boolean;
  dnsValid: boolean;
  mxFound: boolean;
  isDisposable: boolean;
  isRoleBased: boolean;
  reason: string | null;
}

export interface EmailVerificationProvider {
  readonly name: string;
  verify(email: string): Promise<EmailVerificationOutput>;
}
