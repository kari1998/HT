"use client";

import { useAuth } from "@clerk/nextjs";
import { useState } from "react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

type Props = {
    studioId: number;
    projectId: number;
    onSaved: () => Promise<void>;
};

export default function QuoteForm({ studioId, projectId, onSaved }: Props) {
    const { getToken } = useAuth();
    const [amount, setAmount] = useState("");
    const [message, setMessage] = useState("");

    async function save() {
        const kes = Number(amount.replace(/,/g, ""));
        if (!Number.isFinite(kes) || kes <= 0) {
            setMessage("Enter an amount above zero.");
            return;
        }
        setMessage("Saving...");
        try {
            const token = await getToken();
            const res = await fetch(`${API}/api/studios/${studioId}/projects/${projectId}/quote`, {
                method: "PATCH",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
                body: JSON.stringify({ price_cents: Math.round(kes *  100) }),
            });
            if (!res.ok) {
                const data = await res.json().catch(() => null);
                setMessage(typeof data?.detail === "string" ? data.detail : `Could not save (${res.status})`);
                return;
            }
            await onSaved();
            setAmount("");
            setMessage("Quote saved");
        } catch {
            setMessage("The request failed. Check the backend terminal.");
        }
    }

    return (
        <div style={{ marginTop: 6 }}>
            <input
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="New price in KES"
                inputMode="decimal"
                style={{ width: "100%", border: "1px solid #888", padding: 4 }}
            />
            <button onClick={save} style={{ border: "1px solid #888", padding: "2px 8px", marginTop: 4 }}>
                Save quote
            </button>
            {message && <div>{message}</div>}
        </div>
    );
}