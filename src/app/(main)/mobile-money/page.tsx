"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { initPayment, verifyTransaction } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import type { PaymentResponse } from "../../lib/types";

const CURRENCIES = ["XOF", "GHS", "UGX", "RWF", "ZMW", "TZS", "XAF", "NGN", "KES", "ZAR", "USD"];

const FLW_PUBLIC_KEY = process.env.NEXT_PUBLIC_FLW_PUBLIC_KEY;

declare global {
    interface Window {
        FlutterwaveCheckout: (config: Record<string, unknown>) => void;
    }
}

export default function MobileMoneyPaymentPage() {
    const { token, isLoading } = useAuth();
    const router = useRouter();
    const [scriptReady, setScriptReady] = useState(false);

    useEffect(() => {
        if (!isLoading && !token) router.push("/auth/signin");
    }, [token, isLoading, router]);

    useEffect(() => {
        if (typeof window.FlutterwaveCheckout === "function") {
            setScriptReady(true);
            return;
        }
        const script = document.createElement("script");
        script.src = "https://checkout.flutterwave.com/v3.js";
        script.async = true;
        script.onload = () => setScriptReady(true);
        script.onerror = () => console.error("Failed to load Flutterwave checkout script");
        document.body.appendChild(script);
    }, []);

    const [form, setForm] = useState({
        fullName: "",
        email: "",
        amount: "",
        currency: "XOF",
    });
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<PaymentResponse | null>(null);
    const [error, setError] = useState("");

    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
    ) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");

        if (!FLW_PUBLIC_KEY) {
            setError("Payment not configured: missing public key. Contact support.");
            return;
        }

        if (typeof window.FlutterwaveCheckout !== "function") {
            setError("Payment gateway not loaded yet. Please wait a moment and try again.");
            return;
        }

        setLoading(true);

        try {
            const initRes = await initPayment({
                amount: parseFloat(form.amount),
                currency: form.currency,
                paymentType: "MOBILE_MONEY",
                email: form.email,
                fullName: form.fullName,
            });
            const txRef = initRes.txRef!;

            window.FlutterwaveCheckout({
                public_key: FLW_PUBLIC_KEY,
                tx_ref: txRef,
                amount: parseFloat(form.amount),
                currency: form.currency,
                payment_options: "mobilemoney",
                customer: {
                    email: form.email,
                    name: form.fullName,
                },
                customizations: {
                    title: "Fueni Doctor Subscription",
                    description: "Monthly subscription payment",
                },
                callback: (response: unknown) => {
                    const { transaction_id } = response as { transaction_id: number };
                    verifyTransaction(transaction_id, false)
                        .then((verification) => {
                            setResult(verification);
                            if (verification.authUrl) {
                                sessionStorage.setItem("pendingTxRef", verification.txRef || "");
                                sessionStorage.setItem("pendingFlwId", verification.flutterwaveId?.toString() || "");
                                window.location.href = verification.authUrl;
                            }
                        })
                        .catch(() => {
                            setError("Payment completed but verification failed. Contact support.");
                        })
                        .finally(() => {
                            setLoading(false);
                        });
                },
                onclose: () => {
                    setLoading(false);
                },
            });
        } catch (err) {
            console.error("Payment initiation error:", err);
            setError("Failed to initiate payment. Please try again.");
            setLoading(false);
        }
    };

    const handleReset = () => {
        setResult(null);
        setError("");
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
                    Mobile Money Payment
                </h1>

                {!result && (
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="mb-1 block text-sm font-medium text-zinc-700">
                                Full Name
                            </label>
                            <input
                                name="fullName"
                                value={form.fullName}
                                onChange={handleChange}
                                required
                                className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                placeholder="Jean Dupont"
                            />
                        </div>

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
                                className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                placeholder="jean@example.com"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="mb-1 block text-sm font-medium text-zinc-700">
                                    Currency
                                </label>
                                <select
                                    name="currency"
                                    value={form.currency}
                                    onChange={handleChange}
                                    className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                >
                                    {CURRENCIES.map((c) => (
                                        <option key={c} value={c}>
                                            {c}
                                        </option>
                                    ))}
                                </select>
                            </div>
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
                                    className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                    placeholder="5000"
                                />
                            </div>
                        </div>

                        <p className="text-xs text-zinc-500">
                            You will be redirected to Flutterwave&apos;s secure checkout to complete your mobile money payment.
                        </p>

                        <button
                            type="submit"
                            disabled={loading || !scriptReady}
                            className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {loading ? "Opening mobile money checkout..." : "Pay with Mobile Money"}
                        </button>
                    </form>
                )}

                {error && (
                    <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                        {error}
                    </div>
                )}

                {result && !result.authUrl && (
                    <div
                        className={`mt-4 rounded-lg p-4 text-sm ${
                            result.status === "SUCCESSFUL"
                                ? "bg-green-50 text-green-700"
                                : result.status === "FAILED"
                                    ? "bg-red-50 text-red-700"
                                    : "bg-amber-50 text-amber-700"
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
