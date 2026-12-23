"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";

type Payment = {
    id: number;
    amount_cents: number;
    paid_at: string | null;
    note: string | null;
};

type Summary = {
    price_cents: number | null;
    deposit_cents: number | null;
    paid_cents: number;
    remaining_cents: number | null;
};

type Props = {
    studioId: number;
    projectId: number;
    projectTitle: string;
    canRecord: boolean;
    onClose: () => void;
};

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";;

function kes(cents: number | null) {
    if (cents === null) return "not set";
    return `KES ${(cents / 100).toLocaleString()}`;
}

async function errorText(res: Response, fallback: string) {
    try {
        const data = await res.json();
        if (typeof data.detail === "string") return data.detail;
    } catch {

    }
    return `${fallback} (${res.status})`;
}

export default function PaymentsPanel({
    studioId,
    projectId,
    projectTitle,
    canRecord,
    onClose,
}: Props) {
    const { getToken } = useAuth()
    const [payments, setPayments] = useState<Payment[]>([]);
    const [summary, setSummary] = useState<Summary | null>(null);
    const [amount, setAmount] = useState("");
    const [note, setNote] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);

    const base = `${API}/api/studios/${studioId}/projects/${projectId}/payments`;

    const load = useCallback(async () => {
        try {
            const token = await getToken();
            const res = await fetch(base, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) {
                setError(await errorText(res, "Could not load payments"));
                return;
            }
            const data = await res.json();
            setPayments(data.payments);
            setSummary(data.summary);
        } catch (e) {
            console.error(e);
            setError("The request failed. Check the backend terminal for a red error block.");
        } finally {
            setLoading(false);
        }
    }, [getToken, base]);

    useEffect(() => {
        load();
    }, [load]);

    async function recordPayment() {
        setError("");

        const amountKes = Number(amount);
        if (!Number.isFinite(amountKes) || amountKes <= 0) {
            setError("Enter an amount in KES, using digits only.");
            return;
        }

        try {
            const token = await getToken();
            const res = await fetch(base, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    amount_cents: Math.round(amountKes * 100),
                    note: note.trim() || null,
                }),
            });

            if (!res.ok) {
                setError(await errorText(res, "Could not record the payment"));
                return;
            }

            setAmount("");
            setNote("");
            await load();
        } catch (e) {
            console.error(e);
            setError("The request failed. Check the backend terminal for a red error block.");
        }
    }

    const depositReceived =
        summary !== null &&
        summary.deposit_cents !== null &&
        summary.paid_cents >= summary.deposit_cents;

    return (
        <section
            style={{
                border: "1px solid #888",
                borderRadius: 6,
                padding: 16,
                marginBottom: 24,
            }}
        >
            <h2 style={{ marginTop: 0}}>Payments for {projectTitle}</h2>

            {error && <p style={{ color: "red" }}>{error}</p>}

            {loading ? (
                <p>Loading payments...</p>
            ) : (
            <>
                {summary && (
                    <div>
                        <p>Price: {kes(summary.price_cents)}</p>
                        <p>Paid so far: {kes(summary.paid_cents)}</p>
                        <p>Remaining: {kes(summary.remaining_cents)}</p>
                        <p>
                            {depositReceived
                                ? `Deposit received (${kes(summary.deposit_cents)} required).`
                                : `Deposit still to come (${kes(summary.deposit_cents)} required).`}
                        </p>
                        {summary.remaining_cents === 0 && <p>Fully paid.</p>}
                    </div>
                )}

                <h3>Payments recorded</h3>
                {payments.length === 0 && <p>No payments yet.</p>}
                <ul>
                    {payments.map((p) => (
                        <li key={p.id}>
                            {kes(p.amount_cents)}
                            {p.paid_at ? ` on ${new Date(p.paid_at).toLocaleDateString()}` : ""}
                            {p.note ? `, ${p.note}` : ""}
                        </li>
                    ))}
                </ul>

                {canRecord && (
                    <>
                        <h3>Record a payment</h3>
                        <input
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            placeholder="Amount in KES"
                            inputMode="decimal"
                        />{" "}
                        <input
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="M-Pesa code (optional)"
                        />{" "}
                        <button onClick={recordPayment} disabled={!amount.trim()}>
                        Record payment
                        </button>
                    </>
                )}
            </>
        )}

        <p>
            <button onClick={onClose}>Close</button>
        </p>
    </section>
    );
}