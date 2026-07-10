"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";
import { getSubaccounts, createSubaccount, getBanks } from "../../lib/api";
import type { SubaccountResponse, BankResponse } from "../../lib/types";

const COUNTRIES = [
    { code: "SN", name: "Senegal" },
    { code: "CI", name: "Côte d'Ivoire" },
    { code: "ML", name: "Mali" },
    { code: "BJ", name: "Benin" },
    { code: "TG", name: "Togo" },
    { code: "BF", name: "Burkina Faso" },
    { code: "NE", name: "Niger" },
    { code: "CM", name: "Cameroon" },
    { code: "CD", name: "DRC" },
];

export default function SubaccountsPage() {
    const { token, isLoading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!isLoading && !token) router.push("/auth/signin");
    }, [token, isLoading, router]);

    const [subaccounts, setSubaccounts] = useState<SubaccountResponse[]>([]);
    const [banks, setBanks] = useState<BankResponse[]>([]);
    const [loading, setLoading] = useState(true);
    const [banksLoading, setBanksLoading] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    // Form fields
    const [form, setForm] = useState({
        country: "NG",
        accountBank: "",
        accountNumber: "",
        businessName: "",
        businessEmail: "",
        mobileNumber: "",
        splitType: "percentage" as "percentage" | "flat",
        splitValue: "",
    });

    const fetchSubaccounts = useCallback(async () => {
        try {
            setLoading(true);
            const data = await getSubaccounts();
            setSubaccounts(data);
        } catch (err) {
            setError("Failed to load sub-accounts");
        } finally {
            setLoading(false);
        }
    }, []);

    const fetchBanksForCountry = useCallback(async (countryCode: string) => {
        try {
            setBanksLoading(true);
            const data = await getBanks(countryCode);
            setBanks(data);
            if (data.length > 0) {
                setForm((prev) => ({ ...prev, accountBank: data[0].code }));
            } else {
                setForm((prev) => ({ ...prev, accountBank: "" }));
            }
        } catch (err) {
            setError("Failed to fetch banks for the selected country");
        } finally {
            setBanksLoading(false);
        }
    }, []);

    useEffect(() => {
        if (token) {
            fetchSubaccounts();
            fetchBanksForCountry(form.country);
        }
    }, [token, fetchSubaccounts, fetchBanksForCountry, form.country]);

    const handleCountryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const newCountry = e.target.value;
        setForm((prev) => ({ ...prev, country: newCountry }));
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setSuccess("");

        if (!form.accountBank) {
            setError("Please select a bank");
            return;
        }

        const valueNum = parseFloat(form.splitValue);
        if (isNaN(valueNum) || valueNum <= 0) {
            setError("Please enter a valid split value greater than 0");
            return;
        }

        if (form.splitType === "percentage" && (valueNum <= 0 || valueNum > 1)) {
            setError("Percentage split value must be between 0.01 and 1.0 (e.g. 0.1 for 10%)");
            return;
        }

        try {
            setActionLoading(true);
            const response = await createSubaccount({
                accountBank: form.accountBank,
                accountNumber: form.accountNumber,
                businessName: form.businessName,
                businessEmail: form.businessEmail,
                splitType: form.splitType,
                splitValue: valueNum,
                country: form.country,
                mobileNumber: form.mobileNumber,
            });
            setSuccess(`Sub-account "${response.businessName}" registered successfully!`);
            setForm((prev) => ({
                ...prev,
                accountNumber: "",
                businessName: "",
                businessEmail: "",
                mobileNumber: "",
                splitValue: "",
            }));
            fetchSubaccounts();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to create sub-account");
        } finally {
            setActionLoading(false);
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
        <div className="mx-auto max-w-4xl p-6">
            <h1 className="mb-6 text-3xl font-extrabold text-zinc-900">Sub-accounts & Split Payments</h1>

            {error && (
                <div className="mb-6 rounded-xl bg-red-50 p-4 text-sm text-red-700 shadow-sm border border-red-100">
                    <p className="font-semibold">Error</p>
                    <p>{error}</p>
                </div>
            )}

            {success && (
                <div className="mb-6 rounded-xl bg-green-50 p-4 text-sm text-green-700 shadow-sm border border-green-100">
                    <p className="font-semibold">Success</p>
                    <p>{success}</p>
                </div>
            )}

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                {/* Form column */}
                <div className="lg:col-span-5">
                    <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
                        <h2 className="mb-4 text-lg font-bold text-zinc-900">Register Sub-account</h2>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                    Recipient Country
                                </label>
                                <select
                                    value={form.country}
                                    onChange={handleCountryChange}
                                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                >
                                    {COUNTRIES.map((c) => (
                                        <option key={c.code} value={c.code}>
                                            {c.name} ({c.code})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                    Recipient Bank {banksLoading && <span className="animate-pulse text-blue-500">(Loading...)</span>}
                                </label>
                                <select
                                    name="accountBank"
                                    value={form.accountBank}
                                    onChange={handleInputChange}
                                    disabled={banksLoading || banks.length === 0}
                                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none disabled:bg-zinc-50"
                                >
                                    {banks.map((b) => (
                                        <option key={b.code} value={b.code}>
                                            {b.name}
                                        </option>
                                    ))}
                                    {banks.length === 0 && !banksLoading && (
                                        <option value="">No banks found</option>
                                    )}
                                </select>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                    Account Number
                                </label>
                                <input
                                    type="text"
                                    name="accountNumber"
                                    value={form.accountNumber}
                                    onChange={handleInputChange}
                                    required
                                    placeholder="e.g. 0690000032"
                                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                    Business Name
                                </label>
                                <input
                                    type="text"
                                    name="businessName"
                                    value={form.businessName}
                                    onChange={handleInputChange}
                                    required
                                    placeholder="e.g. Acme Retailers Ltd"
                                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                    Business Email
                                </label>
                                <input
                                    type="email"
                                    name="businessEmail"
                                    value={form.businessEmail}
                                    onChange={handleInputChange}
                                    required
                                    placeholder="e.g. finance@acme.com"
                                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                    Mobile Number
                                </label>
                                <input
                                    type="text"
                                    name="mobileNumber"
                                    value={form.mobileNumber}
                                    onChange={handleInputChange}
                                    required
                                    placeholder="e.g. 08012345678"
                                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                        Split Type
                                    </label>
                                    <select
                                        name="splitType"
                                        value={form.splitType}
                                        onChange={handleInputChange}
                                        className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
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
                                        name="splitValue"
                                        value={form.splitValue}
                                        onChange={handleInputChange}
                                        required
                                        placeholder={form.splitType === "percentage" ? "e.g. 0.15 for 15%" : "e.g. 200"}
                                        className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={actionLoading || banksLoading}
                                className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                            >
                                {actionLoading ? "Registering..." : "Register Sub-account"}
                            </button>
                        </form>
                    </div>
                </div>

                {/* Subaccounts List column */}
                <div className="lg:col-span-7">
                    <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm min-h-[400px]">
                        <h2 className="mb-4 text-lg font-bold text-zinc-900">Registered Sub-accounts</h2>
                        {loading ? (
                            <div className="flex justify-center py-20">
                                <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600" />
                            </div>
                        ) : subaccounts.length === 0 ? (
                            <div className="rounded-xl bg-zinc-50 p-8 text-center text-zinc-500 border border-dashed border-zinc-200">
                                <p className="text-lg font-medium text-zinc-700">No sub-accounts registered yet</p>
                                <p className="mt-1 text-sm text-zinc-500">
                                    Register your first sub-account to start splitting payments.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {subaccounts.map((sub) => (
                                    <div
                                        key={sub.id}
                                        className="rounded-xl border border-zinc-150 bg-white p-4 shadow-sm transition hover:shadow-md"
                                    >
                                        <div className="flex flex-col justify-between sm:flex-row sm:items-center">
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <h3 className="font-bold text-zinc-900">{sub.businessName}</h3>
                                                    <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 border border-blue-100">
                                                        {sub.subaccountId}
                                                    </span>
                                                </div>
                                                <p className="text-xs text-zinc-500 mt-0.5">
                                                    {sub.businessEmail} {sub.mobileNumber ? `• ${sub.mobileNumber}` : ""}
                                                </p>
                                            </div>
                                            <div className="mt-2 text-left sm:mt-0 sm:text-right">
                                                <p className="text-xs font-semibold text-zinc-800">
                                                    {sub.bankName}
                                                </p>
                                                <p className="text-xs text-zinc-500">
                                                    Acc: <code className="bg-zinc-50 px-1 rounded">{sub.accountNumber}</code>
                                                </p>
                                            </div>
                                        </div>

                                        <div className="mt-3 flex items-center justify-between bg-zinc-50 rounded-xl p-3 border border-zinc-100">
                                            <div className="text-left">
                                                <p className="text-[10px] uppercase font-bold text-zinc-400">Available Balance</p>
                                                <p className="text-base font-extrabold text-green-600">
                                                    {sub.availableBalance !== undefined ? `₦${sub.availableBalance.toLocaleString(undefined, {minimumFractionDigits: 2})}` : "₦0.00"}
                                                </p>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-[10px] uppercase font-bold text-zinc-400">Ledger Balance</p>
                                                <p className="text-sm font-semibold text-zinc-700">
                                                    {sub.ledgerBalance !== undefined ? `₦${sub.ledgerBalance.toLocaleString(undefined, {minimumFractionDigits: 2})}` : "₦0.00"}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-3 text-xs text-zinc-600">
                                            <span>
                                                Default Split:{" "}
                                                <strong className="text-zinc-800 uppercase">
                                                    {sub.splitType === "percentage"
                                                        ? `${(sub.splitValue * 100).toFixed(1)}%`
                                                        : `${sub.splitValue} unit`}
                                                </strong>
                                            </span>
                                            <span className="text-zinc-400">
                                                Registered: {new Date(sub.createdAt).toLocaleDateString()}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
