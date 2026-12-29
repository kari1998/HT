"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

type Props = {
    studioId: number;
    studioName: string;
    project: {
        id: number;
        title: string;
        stage: string;
        client_name: string | null;
        price_cents: number | null;
        deposit_cents: number | null;
        scope_of_work: string | null;
    };
    number: string | undefined;
    refresh: number | null;
};

function kes(cents: number) {
    return `KES ${(cents / 100).toLocaleString()}`;
}

export default function WhatsAppButton({
    studioId,
    studioName,
    project,
    number,
    refresh,
}: Props) {
    const { getToken } = useAuth();
    const [remaining, setRemaining] = useState<number | null>(null);

    useEffect(() => {
        if (project.stage !== "balance") return;
        let cancelled = false;

        async function loadBalance() {
            setRemaining(null);
            try {
                const token = await getToken();
                const res = await fetch(
                    `${API}/api/studios/${studioId}/projects/${project.id}/payments`,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                if (!res.ok) return;
                const data = await res.json();
                if (!cancelled) setRemaining(data.summary.remaining_cents);
            }   catch (e) {
                console.error(e);
            }
        }
        loadBalance();
        return () => {
            cancelled = true;
        };
    }, [project.id, project.stage, studioId, refresh, getToken]);

    const scope = project.scope_of_work ? ` It covers: ${project.scope_of_work}.` : "";

    if (!number?.startsWith("+")) return null;

    let label = "";
    let text = "";
    const { stage, title, price_cents, deposit_cents } = project;

    if (stage === "quote" && price_cents !== null) {
        label = "Send quote";
        text = `the quote for "${title}" is ${kes(price_cents)}.${scope}. Please let us know if you would like to go ahead.`;
    }   else if (stage === "deposit" && deposit_cents !== null) {
        label = "Request deposit";
        text = `to start work on "${title}", please pay the 50% deposit of ${kes(deposit_cents)}.`;
    }   else if (stage === "review") {
        label = "Ask for review";
    }   else if (stage === "balance" && remaining !== null && remaining > 0) {
        label = "Balance reminder";
        text = `a friendly reminder that the balance for "${title}" is ${kes(remaining)}.`;
    }

    if (!label) return null;

    const message = `Hello ${project.client_name ?? ""}, this is ${studioName}. About your project: ${text}`;

    return (
        <div style={{ marginTop: 6 }}>
            <a
                href={`https://wa.me/${number.slice(1)}?text=${encodeURIComponent(message)}`}
                target="_blank"
                rel="noopener noreferrer"
            >
                {label} on WhatsApp
            </a>
        </div>
    );
}