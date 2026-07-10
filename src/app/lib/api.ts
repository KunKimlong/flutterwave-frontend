import type {
    InitPaymentRequest,
    PaymentResponse,
    SignUpRequest,
    SignInRequest,
    AuthResponse,
    SavedCardResponse,
    TokenChargeRequest,
    ValidateTokenChargeRequest, QuoteResponse,
    SubaccountRequest, SubaccountResponse, BankResponse,
} from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("accessToken");
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

export async function signUp(data: SignUpRequest): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || "Sign up failed");
  }
  return res.json();
}

export async function signIn(data: SignInRequest): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/api/auth/signin`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || "Sign in failed");
  }
  return res.json();
}

export async function initPayment(data: InitPaymentRequest): Promise<PaymentResponse> {
  const res = await fetch(`${API_BASE}/api/payments/init`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || "Payment initiation failed");
  }
  return res.json();
}

export async function verifyTransaction(flutterwaveId: number, saveCard = false): Promise<PaymentResponse> {
  const res = await fetch(`${API_BASE}/api/payments/verify`, {
    method: "POST",
      headers: getAuthHeaders(),
    body: JSON.stringify({ flutterwaveId, saveCard }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || "Verification failed");
  }
  return res.json();
}

export async function getTransaction(id: number): Promise<PaymentResponse> {
  const res = await fetch(`${API_BASE}/api/payments/${id}`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error("Transaction not found");
  return res.json();
}

export async function getTransactionByRef(txRef: string): Promise<PaymentResponse> {
  const res = await fetch(`${API_BASE}/api/payments/ref/${txRef}`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error("Transaction not found");
  return res.json();
}

export async function chargeCardWithToken(
    payload: TokenChargeRequest
): Promise<PaymentResponse> {
    const res = await fetch(`${API_BASE}/api/payments/card/token-charge`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.message || "Tokenized charge failed");
    }
    return res.json();
}

export async function validateTokenizedCharge(
    payload: ValidateTokenChargeRequest
): Promise<PaymentResponse> {
    const res = await fetch(`${API_BASE}/api/payments/card/token-charge/validate`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.message || "Tokenized charge validation failed");
    }
    return res.json();
}

export async function getSavedCards(): Promise<SavedCardResponse[]> {
    const res = await fetch(`${API_BASE}/api/payments/cards`, {
        headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch saved cards");
    return res.json();
}

export async function deleteSavedCard(id: number): Promise<void> {
    const res = await fetch(`${API_BASE}/api/payments/cards/${id}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error("Failed to delete saved card");
}
export async function getPaymentQuote(
    method: "CARD" | "MOBILE_MONEY",
    currency?: string
): Promise<QuoteResponse> {
    const params = new URLSearchParams({ method });
    if (currency) params.set("currency", currency);

    const res = await fetch(`${API_BASE}/api/payments/quote?${params.toString()}`, {
        method: "GET",
        headers: getAuthHeaders(),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.message || "Failed to fetch payment quote");
    }
    return res.json();
}

export async function getSubaccounts(): Promise<SubaccountResponse[]> {
    const res = await fetch(`${API_BASE}/api/subaccounts`, {
        headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch sub-accounts");
    return res.json();
}

export async function createSubaccount(data: SubaccountRequest): Promise<SubaccountResponse> {
    const res = await fetch(`${API_BASE}/api/subaccounts`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(data),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.message || "Failed to register sub-account");
    }
    return res.json();
}

export async function getBanks(country: string): Promise<BankResponse[]> {
    const res = await fetch(`${API_BASE}/api/subaccounts/banks/${country}`, {
        headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch banks list");
    return res.json();
}
