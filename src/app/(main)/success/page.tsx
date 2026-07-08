"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, useState, useRef, Suspense } from "react";
import { verifyTransaction, getTransactionByRef } from "../../lib/api";
import type { PaymentResponse } from "../../lib/types";

const POLL_INTERVAL = 3000;
const POLL_TIMEOUT = 60000;

function SuccessContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<PaymentResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef(Date.now());

    useEffect(() => {
        console.log("Loading success");

        const rawParams = new URLSearchParams(window.location.search);
        const responseParam = rawParams.get("response") || searchParams.get("response");

        console.log("Raw response param present:", !!responseParam);

        let txRef = "";
        let flwId = "";

        if (responseParam) {
            try {
                const parsed = JSON.parse(responseParam);
                txRef = parsed.txRef || "";
                flwId = parsed.id ? String(parsed.id) : "";
            } catch (e) {
                console.error("Failed to parse response param", e);
            }
        }

        if (!txRef) txRef = rawParams.get("tx_ref") || searchParams.get("tx_ref") || sessionStorage.getItem("pendingTxRef") || "";
        if (!flwId) flwId = rawParams.get("transaction_id") || searchParams.get("transaction_id") || sessionStorage.getItem("pendingFlwId") || "";

        sessionStorage.removeItem("pendingTxRef");
        sessionStorage.removeItem("pendingFlwId");

        console.log("Working on verify: flwId " + flwId + " txRef: " + txRef);

        const verify = async (): Promise<PaymentResponse | null> => {
            try {
                if (flwId) {
                    return await verifyTransaction(parseInt(flwId));
                } else if (txRef) {
                    return await getTransactionByRef(txRef);
                }
            } catch {
                // ignore individual poll errors
            }
            return null;
        };

        const doPoll = async () => {
            const res = await verify();
            if (res) {
                setStatus(res);
                if (res.status === "SUCCESSFUL" || res.status === "FAILED") {
                    if (pollRef.current) clearInterval(pollRef.current);
                    setLoading(false);
                    return;
                }
            }
            if (Date.now() - startTimeRef.current > POLL_TIMEOUT) {
                if (pollRef.current) clearInterval(pollRef.current);
                setLoading(false);
                if (!res) {
                    setStatus({ status: "PENDING", message: "Transaction reference not found. Please check your email for confirmation." });
                }
            }
        };

        doPoll();
        pollRef.current = setInterval(doPoll, POLL_INTERVAL);

        return () => {
            if (pollRef.current) clearInterval(pollRef.current);
        };
    }, [searchParams]);

  const isSuccess = status?.status === "SUCCESSFUL";

  return (
    <div className="flex min-h-[calc(100vh-57px)] items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-lg">
        {loading ? (
          <div className="py-8">
            <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600" />
            <p className="text-zinc-600">Verifying payment...</p>
          </div>
        ) : (
          <>
            <div className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full text-3xl ${isSuccess ? "bg-green-100 text-green-600" : "bg-yellow-100 text-yellow-600"}`}>
              {isSuccess ? "\u2713" : "?"}
            </div>
            <h1 className={`mb-2 text-2xl font-bold ${isSuccess ? "text-green-700" : "text-yellow-700"}`}>
              {isSuccess ? "Payment Successful!" : "Payment Pending"}
            </h1>
            <p className="mb-6 text-zinc-600">{status?.message}</p>
            {status?.txRef && (
              <div className="mb-6 rounded-lg bg-zinc-50 p-4 text-left text-sm">
                <div className="flex justify-between py-1">
                  <span className="text-zinc-500">Reference</span>
                  <code className="text-zinc-800">{status.txRef}</code>
                </div>
                {status.flutterwaveId && (
                  <div className="flex justify-between py-1">
                    <span className="text-zinc-500">Flutterwave ID</span>
                    <code className="text-zinc-800">{status.flutterwaveId}</code>
                  </div>
                )}
                {status.amount && (
                  <div className="flex justify-between py-1">
                    <span className="text-zinc-500">Amount</span>
                    <span className="text-zinc-800">{status.currency} {status.amount}</span>
                  </div>
                )}
              </div>
            )}
            <button onClick={() => router.push("/")} className="rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-700">
              Make Another Payment
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default function SuccessPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600" /></div>}>
      <SuccessContent />
    </Suspense>
  );
}
