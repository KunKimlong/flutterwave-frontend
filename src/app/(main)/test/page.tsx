"use client";

import { useEffect, useState } from "react";

// This declares the global function that Flutterwave's script adds to window
declare global {
    interface Window {
        FlutterwaveCheckout: (options: Record<string, unknown>) => void;
    }
}

export default function CheckoutPage() {
    const [scriptLoaded, setScriptLoaded] = useState(false);

    // Load Flutterwave's script once when the page mounts
    useEffect(() => {
        const script = document.createElement("script");
        script.src = "https://checkout.flutterwave.com/v3.js";
        script.async = true;
        script.onload = () => setScriptLoaded(true);
        document.body.appendChild(script);

        return () => {
            document.body.removeChild(script);
        };
    }, []);

    const handlePay = async () => {
        if (!scriptLoaded) return;

        // 1. Ask your own backend to create the transaction reference and hash.
        //    Never generate the payload_hash on the frontend, it needs your secret key.
        const res = await fetch("/api/payments/init", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                // whatever identifies the subscription/doctor being charged
                planId: "fueni-monthly-standard",
            }),
        });
        const { tx_ref, amount, currency, payload_hash } = await res.json();

        // 2. Open the Flutterwave Inline widget with your own branding
        window.FlutterwaveCheckout({
            public_key: process.env.NEXT_PUBLIC_FLW_PUBLIC_KEY,
            tx_ref,
            amount,
            currency,
            payload_hash,
            payment_options: "card, mobilemoneyfranco, ussd",
            customer: {
                email: "doctor@example.com",
                phone_number: "225xxxxxxxx",
                name: "Dr. Example",
            },
            customizations: {
                title: "FUENI",
                description: "Monthly subscription payment",
                logo: "https://your-domain.com/fueni-logo.png",
            },
            callback: async (payment: { transaction_id: string; status: string }) => {
                // 3. Never trust this callback alone. Send the transaction_id to your
                //    backend and verify it against Flutterwave's API before granting access.
                await fetch("/api/payments/verify", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ transaction_id: payment.transaction_id, tx_ref }),
                });
                window.location.href = "/dashboard?payment=success";
            },
            onclose: () => {
                console.log("Checkout closed before completing payment");
            },
        });
    };

    return (
        <main style={{ padding: "40px", maxWidth: "400px", margin: "0 auto" }}>
            <h1>FUENI Subscription</h1>
            <p>Monthly access for your hospital account.</p>
            <button
                onClick={handlePay}
                disabled={!scriptLoaded}
                style={{
                    padding: "12px 20px",
                    background: "#0a7d3e",
                    color: "white",
                    border: "none",
                    borderRadius: "6px",
                    cursor: "pointer",
                }}
            >
                {scriptLoaded ? "Pay now" : "Loading..."}
            </button>
        </main>
    );
}
