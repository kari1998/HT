"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";

type Studio = { id: number; name: string; role: string };
type Me = { email: string; studios: Studio[] };
type Client = {
    id: number;
    full_name: string;
    whatsapp_number: string;
    email: string | null;
};

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

async function errorText(res: Response, fallback: string) {
    try {
        const data = await res.json();
        if (typeof data.detail === "string") return data.detail;
    } catch {

    }
    return `${fallback} (${res.status})`;
}

export default function ClientPage() {
    const { getToken, isLoaded, isSignedIn } = useAuth();
    const [studio, setStudio] = useState<Studio | null>(null);
    const [clients, setClients] = useState<Client[]>([]);
    const [fullName, setFullName] = useState("");
    const [whatsapp, setWhatsapp] = useState("");
    const [email, setEmail] = useState("");
    const [error, setError] = useState("");
    const [ready, setReady] = useState(false);

    const load = useCallback(async () => {
        try {
            const token = await getToken();
            const headers = { Authorization: `Bearer ${token}` };

            const meRes = await fetch(`${API}/api/me`, { headers });
            if (!meRes.ok) throw new Error(await errorText(meRes, "Could not load your account"));
            const me: Me = await meRes.json();

            const first = me.studios[0] ?? null;
            setStudio(first);

            if (first) {
                const res = await fetch(`${API}/api/studios/${first.id}/clients`, {headers});
                if (!res.ok) throw new Error(await errorText(res, "Could not load clients"));
                setClients(await res.json());
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : "Something went wrong");
        } finally {
            setReady(true);
        }
    }, [getToken]);

    useEffect(() => {
        if (isLoaded && isSignedIn) {
            load();
        }
    }, [isLoaded, isSignedIn, load]);

    async function createClient() {
        if (!studio) return;
        setError("");

        try {
            const token = await getToken();
            const res = await fetch(`${API}/api/studios/${studio.id}/clients`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    full_name: fullName.trim(),
                    whatsapp_number: whatsapp.trim(),
                    email: email.trim() || null,
                }),
            });

            if (!res.ok) {
                setError(await errorText(res, "Could not add the clients"));
                return;
            }

            setFullName("");
            setWhatsapp("");
            setEmail("");
            await load();
        }   catch (e) {
            console.error(e);
            setError("The request failed. Check the backend terminal for a red error block.")
        }
    }

     if (!isLoaded) return <p className="text-slate-600">Loading...</p>; // UPDATED: className added
    if (!isSignedIn) return <p>You are not signed in.</p>;
    if (!ready) return <p className="text-slate-600">Checking...</p>; // UPDATED: className added

    return (
        // UPDATED: <main style={{ padding: 40 }}> is now this div, the sidebar handles the page edges
        <div className="mx-auto max-w-4xl">
            {/* UPDATED: the "Back to home" link is removed, the sidebar does that job */}
            <h1>Clients</h1>
            {/* UPDATED: the studio name moved up here, in grey */}
            {studio && <p className="text-slate-600">{studio.name}</p>}

            {/* UPDATED: the error is now a pink box instead of plain red text */}
            {error && (
                <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {error}
                </p>
            )}

            {!studio ? (
                <p>You need a studio first. Create one on the home page.</p>
            ) : (
                <>
                    {/* UPDATED: the old "Studio: name" line is gone, it moved to the top */}
                    {clients.length === 0 && !error && (
                        // UPDATED: className added, and the text now says "No clients yet."
                        <p className="text-slate-600">No clients yet.</p>
                    )}
                    <ul>
                        {clients.map((c) => (
                            // UPDATED: each client is now a card with details left and a button right
                            <li
                                key={c.id}
                                className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                            >
                                {/* UPDATED: name on one line, number and email on the next */}
                                <div>
                                    <p className="mb-0 font-semibold">{c.full_name}</p>
                                    <p className="mb-0 text-sm text-slate-600">
                                        {c.whatsapp_number}
                                        {c.email ? ` · ${c.email}` : ""}
                                    </p>
                                </div>
                                {/* UPDATED: the WhatsApp link is now a green button on the right */}
                                {c.whatsapp_number.startsWith("+") && (
                                    <a
                                        className="inline-flex w-fit items-center rounded-md border border-green-600 px-3 py-1 text-sm font-semibold text-green-700 no-underline hover:bg-green-50"
                                        href={`https://wa.me/${c.whatsapp_number.slice(1)}?text=${encodeURIComponent(
                                            `Hello ${c.full_name}, this is ${studio.name}.`
                                        )}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        Message on WhatsApp
                                    </a>
                                )}
                            </li>
                        ))}
                    </ul>

                    {/* UPDATED: the form now sits inside a white card */}
                    <section className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
                        <h2 className="mt-0">Add a client</h2>
                        {/* UPDATED: the three boxes now have labels and sit in a grid */}
                        <div className="grid gap-3 sm:grid-cols-3">
                            <label className="grid gap-1 text-sm font-medium">
                                Full name
                                <input
                                    value={fullName}
                                    onChange={(e) => setFullName(e.target.value)}
                                    placeholder="e.g. Jane Wanjiru"
                                />
                            </label>
                            <label className="grid gap-1 text-sm font-medium">
                                WhatsApp number
                                <input
                                    value={whatsapp}
                                    onChange={(e) => setWhatsapp(e.target.value)}
                                    placeholder="+2547XXXXXXXX"
                                    inputMode="tel"
                                />
                                {/* UPDATED: hint added under the box */}
                                <span className="text-xs font-normal text-slate-500">
                                    Start with + and the country code to get a WhatsApp button.
                                </span>
                            </label>
                            <label className="grid gap-1 text-sm font-medium">
                                Email (optional)
                                <input
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="name@example.com"
                                    inputMode="email"
                                />
                            </label>
                        </div>
                        {/* UPDATED: the button sits in its own row, and the text now says "Add client" */}
                        <div className="mt-3">
                            <button
                                onClick={createClient}
                                disabled={!fullName.trim() || !whatsapp.trim()}
                            >
                                Add client
                            </button>
                        </div>
                    </section>
                </>
            )}
        </div>
    );
}
