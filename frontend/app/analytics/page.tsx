"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";

type Stats = {
    income: { month: string; cents: number }[];
    outstanding_cents: number;
    conversion_percent: number;
    retention_percent: number;
    total_income_cents: number;
};

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";
const money = (cents: number) => `KES ${(cents / 100).toLocaleString("en-KE")}`;

export default function AnalyticsPage() {
    const { getToken, isLoaded, isSignedIn } = useAuth();
    const [stats, setStats] = useState<Stats | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!isLoaded || !isSignedIn) return;
        async function load() {
            try {
                const headers = { Authorization: `Bearer ${await getToken()}`};
                const meRes = await fetch(`${API}/api/me`, {headers });
                if (!meRes.ok) throw new Error(`Could not load you account (${meRes.status})`);
                const studio = (await meRes.json()).studios[0];
                if (studio?.role !== "owner") throw new Error("Only a studio owner can see analytics.");
                const res = await fetch(`${API}/api/studios/${studio.id}/analytics`, { headers });
                if (!res.ok) throw new Error(`Could not load analytics (${res.status})`);
                setStats(await res.json());
            } catch (e) {
                setError(e instanceof Error ? e.message : "Something went wrong");
            }
        }
        load();
    }, [isLoaded, isSignedIn, getToken]);

    if (!isLoaded) return <p>Loading...</p>;
    if (!isSignedIn) return <p>You are not signed in.</p>;
    if (error) return <p style={{ padding: 40, color: "red" }}>{error}</p>;
    if (!stats) return <p>Checking...</p>;

    const cards = [
        ["Income this month", money(stats.income.at(-1)?.cents ?? 0)],
        ["Unpaid balances", money(stats.outstanding_cents)],
        ["Client conversion", `${stats.conversion_percent}%`],
        ["Client retention", `${stats.retention_percent}%`],
        ["Total income", money(stats.total_income_cents)],
    ];
    const highest = Math.max(1, ...stats.income.map((m) => m.cents));

    return (
        <main style={{ padding: 40 }}>
            <h1>Analytics</h1>
            <div className="my-6 grid gap-3 sm:grid-cols-2">
                {cards.map(([label, value]) => (
                    <div key={label} className="rounded-lg border p-4">
                        <p className="text-sm">{label}</p>
                        <p className="text-2xl font-bold">{value}</p>
                    </div>
                ))}
            </div>
            <h2>Income, last 6 months</h2>
            <ul className="mt-3 space-y-3">
                {stats.income.map((m) => (
                    <li key={m.month}>
                        <div className="flex justify-between text-sm">
                            <span>{m.month}</span>
                            <span>{money(m.cents)}</span>
                        </div>
                        <div className="h-2 rounded bg-blue-600" style={{ width: `${(m.cents / highest) * 100}%` }} />
                    </li>
                ))}
            </ul>
        </main>
    );
}