"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { chargeMobileMoney, getTransactionByRef } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import type { PaymentResponse } from "../../lib/types";

const COUNTRIES: Record<string, { name: string; currency: string; networks: string[]; verified: boolean }> = {
    SN: { name: "Senegal", currency: "XOF", networks: ["Orange Money", "Wave", "Free Money"], verified: true },
    CI: { name: "Côte d'Ivoire", currency: "XOF", networks: ["Orange Money", "MTN", "Moov", "Wave"], verified: true },
    CM: { name: "Cameroon", currency: "XAF", networks: ["MTN", "Orange Money"], verified: true },
    ML: { name: "Mali (unverified)", currency: "XOF", networks: ["Orange Money", "Moov"], verified: false },
    BF: { name: "Burkina Faso (unverified)", currency: "XOF", networks: ["Orange Money", "Moov"], verified: false },
    BJ: { name: "Benin (unverified)", currency: "XOF", networks: ["MTN", "Moov"], verified: false },
    TG: { name: "Togo (unverified)", currency: "XOF", networks: ["T-Money", "Moov"], verified: false },
    NE: { name: "Niger (unverified)", currency: "XOF", networks: ["Orange Money", "Airtel", "Moov"], verified: false },
    RW: { name: "Rwanda Add by own", currency: "RWF", networks: ["Airtel", "MTN"], verified: true },
};

function isValidPhone(phone: string): boolean {
    const digits = phone.replace(/\D/g, "");
    return digits.length >= 8 && digits.length <= 13;
}

export default function MobileMoneyPaymentPage() {
    const { token, isLoading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!isLoading && !token) router.push("/auth/signin");
    }, [token, isLoading, router]);

    const [form, setForm] = useState({
        country: "SN",
        network: COUNTRIES.SN.networks[0],
        phoneNumber: "",
        amount: "",
        email: "",
        fullName: "",
    });
    const [loading, setLoading] = useState(false);
    const [polling, setPolling] = useState(false);
    const [result, setResult] = useState<PaymentResponse | null>(null);
    const [error, setError] = useState("");
    const pollRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        return () => {
            if (pollRef.current) clearInterval(pollRef.current);
        };
    }, []);

    const handleCountryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const country = e.target.value;
        setForm((prev) => ({
            ...prev,
            country,
            network: COUNTRIES[country].networks[0],
        }));
    };

    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
    ) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    const startPolling = (txRef: string) => {
        setPolling(true);
        let attempts = 0;
        pollRef.current = setInterval(async () => {
            attempts++;
            try {
                const v = await getTransactionByRef(txRef);
                if (v.status === "SUCCESSFUL" || v.status === "FAILED") {
                    if (pollRef.current) clearInterval(pollRef.current);
                    setPolling(false);
                    setResult(v);
                }
            } catch {
                // keep trying
            }
            if (attempts >= 40 && pollRef.current) {
                clearInterval(pollRef.current);
                setPolling(false);
            }
        }, 4000);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");

        if (!isValidPhone(form.phoneNumber)) {
            setError("Enter a valid phone number");
            return;
        }

        if (!COUNTRIES[form.country].verified) {
            setError("This country isn't verified yet — contact support before processing real payments here.");
            setLoading(false);
            return;
        }

        setLoading(true);
        try {
            const response = await chargeMobileMoney({
                phoneNumber: form.phoneNumber.replace(/\s/g, ""),
                network: form.network,
                amount: parseFloat(form.amount),
                currency: COUNTRIES[form.country].currency,
                email: form.email,
                fullName: form.fullName,
                country: form.country,
            });
            setResult(response);

            if (response.status === "AWAITING_AUTH" && response.authUrl) {
                window.location.href = response.authUrl;
                return;
            }
            if (response.status === "AWAITING_USSD" && response.txRef) {
                startPolling(response.txRef);
                return;
            }
            if (response.status === "PENDING" && response.txRef) {
                startPolling(response.txRef);
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "Payment failed");
        } finally {
            setLoading(false);
        }
    };

    const handleReset = () => {
        if (pollRef.current) clearInterval(pollRef.current);
        setPolling(false);
        setResult(null);
        setError("");
        setForm({
            country: "SN",
            network: COUNTRIES.SN.networks[0],
            phoneNumber: "",
            amount: "",
            email: "",
            fullName: "",
        });
    };

    if (isLoading) {
        return (
            <div className="flex min-h-screen items-center justify-center">
                <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600" />
            </div>
        );
    }

    if (!token) return null;

    const selectedCountry = COUNTRIES[form.country];
    const showUssd = result?.status === "AWAITING_USSD" && result.ussdCode;
    const isFinal = result?.status === "SUCCESSFUL" || result?.status === "FAILED";

    return (
        <div className="flex min-h-[calc(100vh-57px)] items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
                <h1 className="mb-6 text-center text-2xl font-bold text-zinc-900">
                    Mobile Money Payment
                </h1>

                {!showUssd && !isFinal && (
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="mb-1 block text-sm font-medium text-zinc-700">
                                Country
                            </label>
                            <select
                                name="country"
                                value={form.country}
                                onChange={handleCountryChange}
                                disabled={loading || polling}
                                className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none"
                            >
                                {Object.entries(COUNTRIES).map(([code, c]) => (
                                    <option key={code} value={code}>
                                        {c.name} ({c.currency})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-1 block text-sm font-medium text-zinc-700">
                                Network
                            </label>
                            <select
                                name="network"
                                value={form.network}
                                onChange={handleChange}
                                disabled={loading || polling}
                                className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none"
                            >
                                {selectedCountry.networks.map((n) => (
                                    <option key={n} value={n}>
                                        {n}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-1 block text-sm font-medium text-zinc-700">
                                Phone Number
                            </label>
                            <input
                                name="phoneNumber"
                                value={form.phoneNumber}
                                onChange={handleChange}
                                required
                                disabled={loading || polling}
                                className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none disabled:bg-zinc-50"
                                placeholder="e.g. 771234567"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-sm font-medium text-zinc-700">
                                Full Name
                            </label>
                            <input
                                name="fullName"
                                value={form.fullName}
                                onChange={handleChange}
                                required
                                disabled={loading || polling}
                                className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none disabled:bg-zinc-50"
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
                                disabled={loading || polling}
                                className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none disabled:bg-zinc-50"
                                placeholder="jean@example.com"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-sm font-medium text-zinc-700">
                                Amount ({selectedCountry.currency})
                            </label>
                            <input
                                name="amount"
                                type="number"
                                step="0.01"
                                min="1"
                                value={form.amount}
                                onChange={handleChange}
                                required
                                disabled={loading || polling}
                                className="w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none disabled:bg-zinc-50"
                                placeholder="5000"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {loading ? "Processing..." : "Pay with Mobile Money"}
                        </button>
                    </form>
                )}

                {showUssd && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-center">
                        <p className="mb-2 text-sm font-medium text-amber-800">
                            Dial the code below on your phone to complete payment
                        </p>
                        <p className="my-3 text-2xl font-bold tracking-wide text-amber-900">
                            {result?.ussdCode}
                        </p>
                        <p className="text-xs text-amber-700">
                            {polling ? "Waiting for confirmation…" : "Checking status..."}
                        </p>
                        {polling && (
                            <div className="mx-auto mt-3 h-6 w-6 animate-spin rounded-full border-2 border-amber-300 border-t-amber-700" />
                        )}
                    </div>
                )}

                {error && (
                    <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                        {error}
                    </div>
                )}

                {result && !showUssd && (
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
                        {(isFinal || result.status === "AWAITING_AUTH") && (
                            <button
                                type="button"
                                onClick={handleReset}
                                className="mt-3 rounded-lg border border-zinc-300 px-3 py-1 text-xs text-zinc-700 hover:bg-zinc-100"
                            >
                                {result.status === "SUCCESSFUL" ? "Make Another Payment" : "Try Again"}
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
