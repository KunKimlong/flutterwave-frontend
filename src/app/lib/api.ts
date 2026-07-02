import type {
    CardChargeRequest,
    PaymentResponse,
    SignUpRequest,
    SignInRequest,
    AuthResponse,
    MobileMoneyChargeRequest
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

export async function chargeCard(data: CardChargeRequest): Promise<PaymentResponse> {
  const res = await fetch(`${API_BASE}/api/payments/charge`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || "Payment request failed");
  }
  return res.json();
}

export async function verifyTransaction(flutterwaveId: number): Promise<PaymentResponse> {
  const res = await fetch(`${API_BASE}/api/payments/verify`, {
    method: "POST",
      headers: getAuthHeaders(),
    body: JSON.stringify({ flutterwaveId }),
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

export async function authorizeCard(payload: {
    txRef: string;
    cardNumber: string;
    cvv: string;
    expiryMonth: string;
    expiryYear: string;
    fullName: string;
    email: string;
    amount: number;
    currency: string;
    pin?: string;
    otp?: string;
}): Promise<PaymentResponse> {
    const res = await fetch(`${API_BASE}/api/payments/authorize`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error("Authorization failed");
    return res.json();
}

export async function chargeMobileMoney(
    payload: MobileMoneyChargeRequest
): Promise<PaymentResponse> {
    const res = await fetch(`${API_BASE}/api/payments/mobile-money/charge`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.message || "Mobile money charge failed");
    }
    return res.json();
}

// export async function getTransactionByRef(txRef: string): Promise<PaymentResponse> {
//     const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/payments/ref/${txRef}`, {
//         headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
//     });
//     if (!res.ok) throw new Error("Failed to fetch transaction");
//     return res.json();
// }
