export interface MobileMoneyChargeRequest {
  fullName: string;
  email: string;
  phoneNumber: string;
  network: string;
  amount: number;
  currency: string;
}

export interface CardChargeRequest {
  cardNumber: string;
  cvv: string;
  expiryMonth: string;
  expiryYear: string;
  fullName: string;
  email: string;
  amount: number;
  currency: string;
  pin?: string;
  city?: string;
  address?: string;
  state?: string;
  country?: string;
  zipcode?: string;
}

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

export interface MobileMoneyChargeRequest {
    phoneNumber: string;
    network: string;
    amount: number;
    currency: string;
    email: string;
    fullName: string;
    country: string; // SN, CI, ML, BJ, TG, BF, NE, CM, CD
}
