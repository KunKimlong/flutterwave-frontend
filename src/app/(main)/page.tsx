"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { chargeCard, authorizeCard, verifyTransaction } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { PaymentResponse } from "../lib/types";

const CURRENCIES = ["NGN", "USD", "KES", "GHS", "ZAR", "UGX", "RWF", "XAF"];

const FIELD_LABELS: Record<string, string> = {
    pin: "PIN",
    otp: "OTP",
    city: "City",
    address: "Address",
    state: "State",
    country: "Country",
    zipcode: "Zip Code",
};

function formatCardNumber(value: string): string {
    return value.replace(/\D/g, "").replace(/(.{4})/g, "$1 ").trim().slice(0, 19);
}

function luhnCheck(cardNumber: string): boolean {
    const digits = cardNumber.replace(/\D/g, "");
    if (digits.length < 13 || digits.length > 19) return false;
    let sum = 0;
    let alt = false;
    for (let i = digits.length - 1; i >= 0; i--) {
        let n = parseInt(digits[i], 10);
        if (alt) { n *= 2; if (n > 9) n -= 9; }
        sum += n;
        alt = !alt;
    }
    return sum % 10 === 0;
}

function isValidExpiry(month: string, year: string): boolean {
    const m = parseInt(month, 10);
    if (isNaN(m) || m < 1 || m > 12) return false;
    if (!year) return true;
    const now = new Date();
    const currentYear = now.getFullYear() % 100;
    const currentMonth = now.getMonth() + 1;
    const y = parseInt(year, 10);
    if (isNaN(y)) return false;
    return y > currentYear || (y === currentYear && m >= currentMonth);
}

export default function PaymentPage() {
    const { token, isLoading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!isLoading && !token) router.push("/auth/signin");
    }, [token, isLoading, router]);

    const [form, setForm] = useState({
        cardNumber: "",
        cvv: "",
        expiryMonth: "",
        expiryYear: "",
        fullName: "",
        email: "",
        amount: "",
        currency: "NGN",
        pin: "",
        otp: "",
        city: "",
        address: "",
        state: "",
        country: "",
        zipcode: "",
    });
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<PaymentResponse | null>(null);
    const [error, setError] = useState("");

    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
    ) => {
        const { name, value } = e.target;
        setForm((prev) => ({
            ...prev,
            [name]: name === "cardNumber" ? formatCardNumber(value) : value,
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        const rawCard = form.cardNumber.replace(/\s/g, "");
        if (!luhnCheck(rawCard)) {
            setError("Invalid card number");
            setLoading(false);
            return;
        }
        if (!isValidExpiry(form.expiryMonth, form.expiryYear)) {
            setError("Invalid or expired card date");
            setLoading(false);
            return;
        }

        try {
            // Step 2 — AUTH_REQUIRED, call authorize with PIN or OTP
            if (result?.authRequired && result?.txRef) {
                const authPayload: Record<string, unknown> = {
                    txRef: result.txRef,
                    cardNumber: form.cardNumber.replace(/\s/g, ""),
                    cvv: form.cvv,
                    expiryMonth: form.expiryMonth,
                    expiryYear: form.expiryYear,
                    fullName: form.fullName,
                    email: form.email,
                    amount: parseFloat(form.amount),
                    currency: form.currency,
                };
                if (result.authMode === "otp") {
                    authPayload.otp = form.otp;
                } else {
                    authPayload.pin = form.pin;
                }
                const authResponse = await authorizeCard(authPayload as any);
                setResult(authResponse);
                if (authResponse.authUrl) {
                    sessionStorage.setItem("pendingTxRef", authResponse.txRef || "");
                    sessionStorage.setItem("pendingFlwId", authResponse.flutterwaveId?.toString() || "");
                    window.location.href = authResponse.authUrl;
                    return;
                }
                if (authResponse.status === "PENDING" && authResponse.flutterwaveId) {
                    const poll = setInterval(async () => {
                        try {
                            const v = await verifyTransaction(authResponse.flutterwaveId!);
                            if (v.status === "SUCCESSFUL" || v.status === "FAILED") {
                                clearInterval(poll);
                                setResult(v);
                                setLoading(false);
                            }
                        } catch { }
                    }, 3000);
                    setTimeout(() => clearInterval(poll), 60000);
                    return;
                }
                return;
            }

            // Step 1 — initial charge, no PIN yet
            const response = await chargeCard({
                cardNumber: form.cardNumber.replace(/\s/g, ""),
                cvv: form.cvv,
                expiryMonth: form.expiryMonth,
                expiryYear: form.expiryYear,
                fullName: form.fullName,
                email: form.email,
                amount: parseFloat(form.amount),
                currency: form.currency,
            });
            setResult(response);

            if (response.authUrl) {
                sessionStorage.setItem("pendingTxRef", response.txRef || "");
                sessionStorage.setItem("pendingFlwId", response.flutterwaveId?.toString() || "");
                window.location.href = response.authUrl;
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "Payment failed");
        } finally {
            setLoading(false);
        }
    };
    const handleReset = () => {
        setResult(null);
        setError("");
        setForm((prev) => ({ ...prev, pin: "", otp: "", city: "", address: "", state: "", country: "", zipcode: "" }));
    };

    if (isLoading) {
        return (
            <div className="flex min-h-screen items-center justify-center">
                <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600" />
            </div>
        );
    }

    if (!token) return null;

    return (
        <div className="flex min-h-[calc(100vh-57px)] items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
                <h1 className="mb-6 text-center text-2xl font-bold text-zinc-900">
                    Flutterwave Card Payment
                </h1>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Full Name */}
                    <div>
                        <label className="mb-1 block text-sm font-medium text-zinc-700">
                            Full Name
                        </label>
                        <input
                            name="fullName"
                            value={form.fullName}
                            onChange={handleChange}
                            required
                            disabled={!!result?.authRequired}
                            className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none disabled:bg-zinc-50 disabled:text-zinc-400"
                            placeholder="John Doe"
                        />
                    </div>

                    {/* Email */}
                    <div>
                        <label className="mb-1 block text-sm font-medium text-zinc-700">
                            Email
                        </label>
                        <input
                            name="email"
                            type="email"
                            value={form.email}
                            onChange={handleChange}
                            required
                            disabled={!!result?.authRequired}
                            className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none disabled:bg-zinc-50 disabled:text-zinc-400"
                            placeholder="john@example.com"
                        />
                    </div>

                    {/* Card Number */}
                    <div>
                        <label className="mb-1 block text-sm font-medium text-zinc-700">
                            Card Number
                        </label>
                        <input
                            name="cardNumber"
                            value={form.cardNumber}
                            onChange={handleChange}
                            required
                            maxLength={19}
                            inputMode="numeric"
                            disabled={!!result?.authRequired}
                            className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none disabled:bg-zinc-50 disabled:text-zinc-400"
                            placeholder="5531 8866 5214 2950"
                        />
                    </div>

                    {/* Expiry */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="mb-1 block text-sm font-medium text-zinc-700">
                                Expiry Month
                            </label>
                            <input
                                name="expiryMonth"
                                value={form.expiryMonth}
                                onChange={handleChange}
                                required
                                maxLength={2}
                                disabled={!!result?.authRequired}
                                className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none disabled:bg-zinc-50 disabled:text-zinc-400"
                                placeholder="09"
                            />
                        </div>
                        <div>
                            <label className="mb-1 block text-sm font-medium text-zinc-700">
                                Expiry Year
                            </label>
                            <input
                                name="expiryYear"
                                value={form.expiryYear}
                                onChange={handleChange}
                                required
                                maxLength={2}
                                disabled={!!result?.authRequired}
                                className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none disabled:bg-zinc-50 disabled:text-zinc-400"
                                placeholder="32"
                            />
                        </div>
                    </div>

                    {/* CVV + Currency */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="mb-1 block text-sm font-medium text-zinc-700">
                                CVV
                            </label>
                            <input
                                name="cvv"
                                type="password"
                                value={form.cvv}
                                onChange={handleChange}
                                required
                                maxLength={4}
                                disabled={!!result?.authRequired}
                                className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none disabled:bg-zinc-50 disabled:text-zinc-400"
                                placeholder="564"
                            />
                        </div>
                        <div>
                            <label className="mb-1 block text-sm font-medium text-zinc-700">
                                Currency
                            </label>
                            <select
                                name="currency"
                                value={form.currency}
                                onChange={handleChange}
                                disabled={!!result?.authRequired}
                                className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none disabled:bg-zinc-50 disabled:text-zinc-400"
                            >
                                {CURRENCIES.map((c) => (
                                    <option key={c} value={c}>
                                        {c}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Amount */}
                    <div>
                        <label className="mb-1 block text-sm font-medium text-zinc-700">
                            Amount
                        </label>
                        <input
                            name="amount"
                            type="number"
                            step="0.01"
                            min="1"
                            value={form.amount}
                            onChange={handleChange}
                            required
                            disabled={!!result?.authRequired}
                            className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none disabled:bg-zinc-50 disabled:text-zinc-400"
                            placeholder="100.00"
                        />
                    </div>

                    {/* PIN / AVS fields */}
                    {result?.authRequired && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                            <p className="mb-3 text-sm font-medium text-amber-800">
                    {result.authMode === "pin"
                        ? "This card requires a PIN. Please enter your card PIN."
                        : result.authMode === "otp"
                            ? "An OTP has been sent to your phone. Please enter it below."
                            : "This card requires address verification. Please enter your billing address."}
                            </p>
                            <div className="space-y-3">
                                {result.requiredFields?.map((field) => (
                                    <div key={field}>
                                        <label className="mb-1 block text-sm font-medium text-zinc-700">
                                            {FIELD_LABELS[field] ||
                                                field.charAt(0).toUpperCase() + field.slice(1)}
                                        </label>
                                        <input
                                            name={field}
                                            type={field === "pin" ? "password" : "text"}
                                            value={form[field as keyof typeof form] as string}
                                            onChange={handleChange}
                                            required
                                            maxLength={field === "pin" ? 4 : field === "otp" ? 6 : undefined}
                                            className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                            placeholder={`Enter your ${FIELD_LABELS[field] || field}`}
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Submit */}
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {loading
                            ? "Processing..."
                            : result?.authRequired
                                ? "Submit & Pay"
                                : "Pay Now"}
                    </button>

                    {/* Try again */}
                    {result?.authRequired && (
                        <button
                            type="button"
                            onClick={handleReset}
                            className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm text-zinc-600 transition hover:bg-zinc-50"
                        >
                            Start Over
                        </button>
                    )}
                </form>

                {/* Error */}
                {error && (
                    <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                        {error}
                    </div>
                )}

                {/* Result display */}
                {result && !result.authUrl && !result.authRequired && (
                    <div
                        className={`mt-4 rounded-lg p-4 text-sm ${
                            result.status === "SUCCESSFUL"
                                ? "bg-green-50 text-green-700"
                                : result.status === "PENDING"
                                    ? "bg-amber-50 text-amber-700"
                                    : "bg-red-50 text-red-700"
                        }`}
                    >
                        <p className="font-semibold">{result.status}</p>
                        <p>{result.message}</p>
                        {result.txRef && (
                            <p className="mt-1 text-xs">
                                Ref: <code>{result.txRef}</code>
                            </p>
                        )}
                        {result.status === "SUCCESSFUL" && (
                            <button
                                type="button"
                                onClick={handleReset}
                                className="mt-3 rounded-lg border border-green-300 px-3 py-1 text-xs text-green-700 hover:bg-green-100"
                            >
                                Make Another Payment
                            </button>
                        )}
                    </div>
                )}

                <p className="mt-6 text-center text-xs text-zinc-400">
                    Powered by Flutterwave
                </p>
            </div>
        </div>
    );
}
