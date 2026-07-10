"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { initPayment, verifyTransaction, getPaymentQuote, getSubaccounts } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { PaymentResponse, QuoteResponse, SubaccountResponse } from "../lib/types";

// Only currencies your target corridors actually support via Flutterwave mobile money.
// XOF: Burkina Faso, Côte d'Ivoire, Senegal (UEMOA)
// XAF: Cameroon (CEMAC)
const MOMO_CURRENCIES = ["XAF", "XOF"] as const;
type MomoCurrency = (typeof MOMO_CURRENCIES)[number];
type PaymentMethod = "card" | "mobile_money";

const FLW_PUBLIC_KEY = process.env.NEXT_PUBLIC_FLW_PUBLIC_KEY;

declare global {
    interface Window {
        FlutterwaveCheckout: (config: Record<string, unknown>) => void;
    }
}

export default function PaymentPage() {
    const { token, isLoading, user: authUser } = useAuth();
    const router = useRouter();
    const [scriptReady, setScriptReady] = useState(false);
    const [subaccounts, setSubaccounts] = useState<SubaccountResponse[]>([]);
    const [isSplit, setIsSplit] = useState(false);
    const [selectedSubaccountId, setSelectedSubaccountId] = useState("");
    const [splitType, setSplitType] = useState<"percentage" | "flat">("percentage");
    const [splitValue, setSplitValue] = useState("");

    useEffect(() => {
        if (token) {
            getSubaccounts()
                .then((data) => {
                    setSubaccounts(data);
                    if (data.length > 0) {
                        setSelectedSubaccountId(data[0].subaccountId);
                        setSplitType(data[0].splitType);
                        setSplitValue(data[0].splitValue.toString());
                    }
                })
                .catch((err) => console.error("Failed to fetch sub-accounts for split", err));
        }
    }, [token]);

    const handleSubaccountChange = (subaccountId: string) => {
        setSelectedSubaccountId(subaccountId);
        const sub = subaccounts.find((s) => s.subaccountId === subaccountId);
        if (sub) {
            setSplitType(sub.splitType);
            setSplitValue(sub.splitValue.toString());
        }
    };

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

    const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("card");
    const [momoCurrency, setMomoCurrency] = useState<MomoCurrency>("XAF");

    // The backend is always the source of truth for the amount — for card
    // this is just the EUR plan price, for mobile money it's the pegged
    // conversion. Never compute or hardcode an amount on the client.
    const [quote, setQuote] = useState<QuoteResponse | null>(null);
    const [quoteLoading, setQuoteLoading] = useState(false);
    const [quoteError, setQuoteError] = useState("");

    const [form, setForm] = useState({
        fullName: authUser ? `${authUser.firstName} ${authUser.lastName}` : "",
        email: authUser?.email || "",
    });

    useEffect(() => {
        if (authUser) {
            setForm((prev) => ({
                ...prev,
                fullName: `${authUser.firstName} ${authUser.lastName}`,
                email: authUser.email,
            }));
        }
    }, [authUser]);

    // Fetch a fresh quote whenever the method or currency changes.
    // Card and mobile money both go through this — symmetric, one rule.
    useEffect(() => {
        let cancelled = false;
        setQuoteLoading(true);
        setQuoteError("");
        setQuote(null);

        getPaymentQuote(paymentMethod === "card" ? "CARD" : "MOBILE_MONEY", paymentMethod === "mobile_money" ? momoCurrency : undefined)
            .then((res) => {
                if (!cancelled) setQuote(res);
            })
            .catch(() => {
                if (!cancelled) setQuoteError("Could not fetch payment quote. Please try again.");
            })
            .finally(() => {
                if (!cancelled) setQuoteLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [paymentMethod, momoCurrency]);

    const [saveCard, setSaveCard] = useState(false);
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<PaymentResponse | null>(null);
    const [error, setError] = useState("");

    const handleSubmit = useCallback(
        async (e: React.FormEvent) => {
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

            if (!quote) {
                setError("Payment quote not ready yet. Please wait a moment and try again.");
                return;
            }

            const isCard = paymentMethod === "card";
            setLoading(true);

            try {
                const paymentType = isCard ? "CARD" : "MOBILE_MONEY";
                const initRes = await initPayment({
                    amount: quote.amount,
                    currency: quote.currency,
                    paymentType,
                    email: form.email,
                    fullName: form.fullName,
                    splitSubaccountId: isSplit ? selectedSubaccountId : undefined,
                    splitType: isSplit ? splitType : undefined,
                    splitValue: isSplit ? parseFloat(splitValue) : undefined,
                });
                const txRef = initRes.txRef!;
                const paymentOptions = isCard ? "card" : "mobilemoney";

                window.FlutterwaveCheckout({
                    public_key: FLW_PUBLIC_KEY,
                    tx_ref: txRef,
                    payment_options: paymentOptions,
                    amount: quote.amount,
                    currency: quote.currency,
                    customer: {
                        email: form.email,
                        name: form.fullName,
                    },
                    subaccounts: isSplit && selectedSubaccountId ? [
                        {
                            id: selectedSubaccountId,
                            transaction_charge_type: splitType,
                            transaction_charge: splitValue,
                        }
                    ] : undefined,
                    customizations: {
                        title: "Fueni Doctor Subscription",
                        description: "Monthly subscription payment",
                    },
                    meta: {
                        quoteRef: quote.quoteRef,
                    },
                    callback: (response: unknown) => {
                        const { transaction_id } = response as { transaction_id: number };
                        verifyTransaction(transaction_id, saveCard)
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
        },
        [form.email, form.fullName, paymentMethod, quote, saveCard, isSplit, selectedSubaccountId, splitType, splitValue]
    );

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
                <h1 className="mb-6 text-center text-2xl font-bold text-zinc-900">Payment</h1>

                {!result && (
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => setPaymentMethod("card")}
                                className={`rounded-lg px-4 py-3 text-sm font-semibold transition ${
                                    paymentMethod === "card"
                                        ? "bg-blue-600 text-white"
                                        : "border border-zinc-300 text-zinc-700 hover:bg-zinc-50"
                                }`}
                            >
                                Card Payment
                            </button>
                            <button
                                type="button"
                                onClick={() => setPaymentMethod("mobile_money")}
                                className={`rounded-lg px-4 py-3 text-sm font-semibold transition ${
                                    paymentMethod === "mobile_money"
                                        ? "bg-blue-600 text-white"
                                        : "border border-zinc-300 text-zinc-700 hover:bg-zinc-50"
                                }`}
                            >
                                Mobile Money
                            </button>
                        </div>

                        <div className="rounded-lg bg-zinc-50 p-3 text-sm text-zinc-600">
                            <span className="font-medium">{form.fullName}</span> &middot; {form.email}
                        </div>

                        {paymentMethod === "mobile_money" && (
                            <div>
                                <label className="mb-1 block text-sm font-medium text-zinc-700">Country / Currency</label>
                                <select
                                    value={momoCurrency}
                                    onChange={(e) => setMomoCurrency(e.target.value as MomoCurrency)}
                                    className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                >
                                    <option value="XAF">XAF &mdash; Cameroon</option>
                                    <option value="XOF">XOF &mdash; Burkina Faso / Côte d&apos;Ivoire / Senegal</option>
                                </select>
                            </div>
                        )}

                        <div className="rounded-lg bg-blue-50 p-3 text-center text-sm text-blue-700">
                            {quoteLoading && "Fetching amount..."}
                            {!quoteLoading && quote && (
                                <>
                                    Monthly subscription &mdash; <strong>{quote.amount.toLocaleString()} {quote.currency}</strong>
                                    {quote.currency !== "EUR" && (
                                        <div className="mt-1 text-xs text-blue-500">
                                            ({quote.baseAmountEur} EUR at 1 EUR ≈ {(1 / quote.rate).toLocaleString(undefined, { maximumFractionDigits: 3 })} {quote.currency})
                                        </div>
                                    )}
                                </>
                            )}
                            {!quoteLoading && !quote && !quoteError && "Preparing amount..."}
                        </div>

                        {quoteError && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{quoteError}</div>}

                        {paymentMethod === "card" && (
                            <label className="flex items-center gap-2 text-sm text-zinc-700">
                                <input
                                    type="checkbox"
                                    checked={saveCard}
                                    onChange={(e) => setSaveCard(e.target.checked)}
                                    className="rounded border-zinc-300 text-blue-600 focus:ring-blue-500"
                                />
                                Save card for future payments
                            </label>
                        )}

                        {subaccounts.length > 0 && (
                            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 space-y-3">
                                <label className="flex items-center gap-2 text-sm font-semibold text-zinc-700">
                                    <input
                                        type="checkbox"
                                        checked={isSplit}
                                        onChange={(e) => setIsSplit(e.target.checked)}
                                        className="rounded border-zinc-300 text-blue-600 focus:ring-blue-500"
                                    />
                                    Split payment with sub-account
                                </label>
                                
                                {isSplit && (
                                    <div className="space-y-3 pt-2 border-t border-zinc-200">
                                        <div>
                                            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                                Select Sub-account
                                            </label>
                                            <select
                                                value={selectedSubaccountId}
                                                onChange={(e) => handleSubaccountChange(e.target.value)}
                                                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                            >
                                                {subaccounts.map((sub) => (
                                                    <option key={sub.id} value={sub.subaccountId}>
                                                        {sub.businessName} ({sub.subaccountId})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2">
                                            <div>
                                                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                                    Split Type
                                                </label>
                                                <select
                                                    value={splitType}
                                                    onChange={(e) => setSplitType(e.target.value as "percentage" | "flat")}
                                                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                                >
                                                    <option value="percentage">Percentage</option>
                                                    <option value="flat">Flat Amount</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                                    Split Value
                                                </label>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    value={splitValue}
                                                    onChange={(e) => setSplitValue(e.target.value)}
                                                    required
                                                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        <p className="text-xs text-zinc-500">
                            {paymentMethod === "card"
                                ? "You will be redirected to Flutterwave's secure checkout to enter your card details."
                                : "You will be redirected to Flutterwave's secure checkout to complete your mobile money payment."}
                        </p>

                        <button
                            type="submit"
                            disabled={loading || !scriptReady || quoteLoading || !quote}
                            className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {loading
                                ? "Opening secure checkout..."
                                : paymentMethod === "card"
                                    ? "Pay with Card"
                                    : "Pay with Mobile Money"}
                        </button>
                    </form>
                )}

                {error && <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

                {result && !result.authUrl && (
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

                <p className="mt-6 text-center text-xs text-zinc-400">Powered by Flutterwave</p>
            </div>
        </div>
    );
}
