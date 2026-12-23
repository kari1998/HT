"use client"

import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";

type Studio = { id: number; name: string; role: string };
type Me = { studios: Studio[] };

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export default function SettingsPage() {
    const { getToken, isLoaded, isSignedIn } = useAuth();
    const [studio, setStudio] = useState<Studio | null>(null);
    const [number, setNumber] = useState("");
    const [message, setMessage] = useState("");
    const [ready, setReady] = useState(false);

    useEffect(() => {
        if (!isLoaded || !isSignedIn) return;

        async function load() {
            try {
                const token = await getToken();
                const headers = { Authorization: `Bearer ${token}` };

                const meRes = await fetch(`${API}/api/me`, {headers });
                if (!meRes.ok) throw new Error(`Could not load your account (${meRes.status})`);
                const me: Me = await meRes.json();

                const first = me.studios[0] ?? null;
                setStudio(first);

                if (first?.role === "owner") {
                    const res = await fetch(`${API}/api/studios/${first.id}/settings`, { headers });
                    if (!res.ok) throw new Error(`Could not load settings (${res.status})`);
                    const data = await res.json();
                    setNumber(data.whatsapp_number ?? "");
                }
            } catch (e) {
                setMessage(e instanceof Error ? e.message : "Something went wrong");
            } finally {
                setReady(true);
            }
        }

        load();
    }, [isLoaded, isSignedIn, getToken]);

    async function save() {
        if (!studio) return;
        setMessage("");
        try {
            const token = await getToken();
            const res = await fetch(`${API}/api/studios/${studio.id}/settings`, {
                method: "PATCH",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ whatsapp_number: number }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok) {
                const detail = typeof data?.detail === "string" ? data.detail : "Could not save";
                setMessage(`${detail} (${res.status})`);
                return;
            }
            setNumber(data.whatsapp_number ?? "");
            setMessage("Saved.");
        }   catch (e) {
            console.error(e);
            setMessage("No answer from the backend. Check the backend terminal.");
        }
    }

    if (!isLoaded) return <p>Loading...</p>;
    if (!isSignedIn) return <p>You are not signed in.</p>;
    if (!ready) return <p>Checking...</p>

    return (
        <main style={{ padding: 40 }}>
            <p>
                <a href="/">Back to home</a>
            </p>
            <h1>Studio settings</h1>
            {message && <p>{message}</p>}

            {!studio ? (
                <p>You need a studio first. Create one on the home page.</p>
            ) : studio.role !== "owner" ? (
                <p>Only the studio owner can change settings</p>
            ) : (
                <>
                    <p>Studio: {studio.name}</p>
                    <p>This WhatsApp number is shown on your public page.</p>
                    <input
                        value={number}
                        onChange={(e) => setNumber(e.target.value)}
                        placeholder="+2547.........."
                        inputMode="tel"
                    />
                    <button onClick={save}>Save</button>
                </>
            )}
        </main>
    );
}