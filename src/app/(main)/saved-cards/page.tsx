"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteSavedCard, getSavedCards, chargeCardWithToken, validateTokenizedCharge, getSubaccounts } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import type { SavedCardResponse, SubaccountResponse } from "../../lib/types";

const CURRENCIES = ["NGN", "USD", "KES", "GHS", "ZAR", "UGX", "RWF", "XAF"];

export default function SavedCardsPage() {
    const { token, isLoading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!isLoading && !token) router.push("/auth/signin");
    }, [token, isLoading, router]);

    const [cards, setCards] = useState<SavedCardResponse[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [chargeCardId, setChargeCardId] = useState<number | null>(null);
    const [chargeAmount, setChargeAmount] = useState("");
    const [chargeCurrency, setChargeCurrency] = useState("NGN");
    const [chargeLoading, setChargeLoading] = useState(false);
    const [chargeResult, setChargeResult] = useState<string | null>(null);
    const [pendingTxRef, setPendingTxRef] = useState<string | null>(null);
    const [otpValue, setOtpValue] = useState("");
    const [otpLoading, setOtpLoading] = useState(false);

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
                .catch((err) => console.error("Failed to fetch sub-accounts", err));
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

    const fetchCards = useCallback(async () => {
        try {
            setLoading(true);
            const data = await getSavedCards();
            setCards(data);
        } catch {
            setError("Failed to load saved cards");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (token) fetchCards();
    }, [token, fetchCards]);

    const handleDelete = async (id: number) => {
        try {
            await deleteSavedCard(id);
            setCards((prev) => prev.filter((c) => c.id !== id));
        } catch {
            setError("Failed to delete card");
        }
    };

    const handleCharge = async (cardId: number) => {
        if (!chargeAmount || parseFloat(chargeAmount) < 1) {
            setError("Enter a valid amount");
            return;
        }
        setChargeLoading(true);
        setChargeResult(null);
        setError("");
        setPendingTxRef(null);
        setOtpValue("");
        try {
            const result = await chargeCardWithToken({
                savedCardId: cardId,
                amount: parseFloat(chargeAmount),
                currency: chargeCurrency,
                splitSubaccountId: isSplit ? selectedSubaccountId : undefined,
                splitType: isSplit ? splitType : undefined,
                splitValue: isSplit ? parseFloat(splitValue) : undefined,
            });
            console.log(result);
            if (result.authRequired && result.authMode === "redirect" && result.redirectUrl) {
                console.log("Work....")
                window.location.href = result.redirectUrl;
            }
            else if (result.authRequired && result.authMode === "otp" && result.txRef) {
                setPendingTxRef(result.txRef);
                setChargeResult(`OTP required: ${result.message}`);
            } else {
                setChargeResult(`${result.status}: ${result.message}`);
                if (result.status === "SUCCESSFUL") {
                    setChargeCardId(null);
                    setChargeAmount("");
                }
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "Charge failed");
        } finally {
            setChargeLoading(false);
        }
    };

    const handleOtpValidate = async () => {
        if (!otpValue.trim()) {
            setError("Enter the OTP sent to your phone");
            return;
        }
        if (!pendingTxRef) return;
        setOtpLoading(true);
        setError("");
        try {
            const result = await validateTokenizedCharge({
                txRef: pendingTxRef,
                otp: otpValue.trim(),
            });
            setChargeResult(`${result.status}: ${result.message}`);
            setPendingTxRef(null);
            setOtpValue("");
            if (result.status === "SUCCESSFUL") {
                setChargeCardId(null);
                setChargeAmount("");
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "Validation failed");
        } finally {
            setOtpLoading(false);
        }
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
        <div className="mx-auto max-w-2xl p-6">
            <h1 className="mb-6 text-2xl font-bold text-zinc-900">Saved Cards</h1>

            {error && (
                <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
            )}

            {chargeResult && (
                <div className="mb-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-700">{chargeResult}</div>
            )}

            {loading ? (
                <div className="flex justify-center py-12">
                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600" />
                </div>
            ) : cards.length === 0 ? (
                <div className="rounded-lg bg-zinc-50 p-8 text-center text-zinc-500">
                    <p className="text-lg font-medium">No saved cards yet</p>
                    <p className="mt-1 text-sm">Save a card during checkout to see it here.</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {cards.map((card) => (
                        <div key={card.id} className="rounded-xl border border-zinc-200 bg-white p-5">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="flex h-10 w-14 items-center justify-center rounded-lg bg-blue-100 text-sm font-bold text-blue-700">
                                        {card.cardType || "CARD"}
                                    </div>
                                    <div>
                                        <p className="font-medium text-zinc-900">
                                            **** {card.lastFour}
                                        </p>
                                        <p className="text-xs text-zinc-500">
                                            {card.expiry ? `Expires ${card.expiry}` : ""} &middot; {card.email}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => handleDelete(card.id)}
                                    className="rounded-lg px-3 py-1 text-sm text-red-600 hover:bg-red-50"
                                >
                                    Delete
                                </button>
                            </div>

                            {chargeCardId === card.id && !pendingTxRef && (
                                <div className="mt-4 border-t border-zinc-100 pt-4">
                                    {subaccounts.length > 0 && (
                                        <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-4 space-y-3 w-full">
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

                                    <div className="flex items-end gap-3 mt-4">
                                        <div>
                                            <label className="mb-1 block text-xs font-medium text-zinc-600">Amount</label>
                                            <input
                                                type="number"
                                                step="0.01"
                                                min="1"
                                                value={chargeAmount}
                                                onChange={(e) => setChargeAmount(e.target.value)}
                                                className="w-32 rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                                placeholder="100.00"
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs font-medium text-zinc-600">Currency</label>
                                            <select
                                                value={chargeCurrency}
                                                onChange={(e) => setChargeCurrency(e.target.value)}
                                                className="rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                            >
                                                {CURRENCIES.map((c) => (
                                                    <option key={c} value={c}>{c}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <button
                                            onClick={() => handleCharge(card.id)}
                                            disabled={chargeLoading}
                                            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
                                        >
                                            {chargeLoading ? "Charging..." : "Pay"}
                                        </button>
                                        <button
                                            onClick={() => { setChargeCardId(null); setChargeAmount(""); setChargeResult(null); }}
                                            className="rounded-lg px-3 py-2 text-sm text-zinc-500 hover:bg-zinc-100"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </div>
                            )}

                            {chargeCardId === card.id && pendingTxRef && (
                                <div className="mt-4 border-t border-zinc-100 pt-4">
                                    <div className="flex items-end gap-3">
                                        <div>
                                            <label className="mb-1 block text-xs font-medium text-zinc-600">OTP</label>
                                            <input
                                                type="text"
                                                value={otpValue}
                                                onChange={(e) => setOtpValue(e.target.value)}
                                                className="w-32 rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                                placeholder="Enter OTP"
                                                maxLength={10}
                                            />
                                        </div>
                                        <button
                                            onClick={handleOtpValidate}
                                            disabled={otpLoading}
                                            className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-green-700 disabled:opacity-50"
                                        >
                                            {otpLoading ? "Validating..." : "Validate"}
                                        </button>
                                        <button
                                            onClick={() => { setPendingTxRef(null); setOtpValue(""); setChargeResult(null); }}
                                            className="rounded-lg px-3 py-2 text-sm text-zinc-500 hover:bg-zinc-100"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </div>
                            )}

                            {chargeCardId !== card.id && (
                                <button
                                    onClick={() => { setChargeCardId(card.id); setChargeResult(null); setError(""); }}
                                    className="mt-3 rounded-lg bg-zinc-100 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-200"
                                >
                                    Pay with this card
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
