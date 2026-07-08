export interface PaymentResponse {
  status: string;
  message: string;
  txRef?: string;
  flwRef?: string;
  flutterwaveId?: number;
  amount?: number;
  currency?: string;
  paymentType?: string;
  authUrl?: string | null;
  redirectUrl?: string;
  authRequired?: boolean;
  authMode?: string;
  requiredFields?: string[];
  phoneNumber?: string;
  network?: string;
  ussdCode?: string;
  cardLastFour?: string;
}

export interface SavedCardResponse {
  id: number;
  lastFour: string;
  expiry: string;
  cardType: string;
  email: string;
}

export interface ValidateTokenChargeRequest {
  txRef: string;
  otp: string;
}

export interface TokenChargeRequest {
  savedCardId: number;
  amount: number;
  currency: string;
  fullName?: string;
  email?: string;
}

export interface SignUpRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export interface SignInRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  accessToken: string;
  email: string;
  firstName: string;
  lastName: string;
  expiresIn: number;
}

export interface InitPaymentRequest {
  amount: number;
  currency: string;
  paymentType: string;
  email?: string;
  fullName?: string;
}

export interface QuoteResponse {
    amount: number;
    currency: string;
    rate: number;
    baseAmountEur: number;
    quoteRef: string;
    expiresAt: string; // ISO instant string from Java's Instant
}
