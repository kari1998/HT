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

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";;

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
    const [error, SetError] = useState("");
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
            SetError(e instanceof Error ? e.message : "Something went wrong");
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
        SetError("");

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
                SetError(await errorText(res, "Could not add the clients"));
                return;
            }

            setFullName("");
            setWhatsapp("");
            setEmail("");
            await load();
        }   catch (e) {
            console.error(e);
            SetError("The request failed. Check the backend terminal for a red error block.")
        }
    }

    if (!isLoaded) return <p>Loading...</p>;
    if (!isSignedIn) return <p>You are not signed in.</p>;
    if (!ready) return <p>Checking...</p>;

    return(
        <main style={{ padding: 40 }}>
            <p>
                <a href="/">Back to home</a>
            </p>
            <h1>Clients</h1>

            {error && <p style={{ color: "red" }}>{error}</p>}

            {!studio ? (
                <p>You need a studio first. Create one on the home page.</p>
            ) : (
                <>
                    <p>Studio: {studio.name}</p>

                    {clients.length === 0 && !error && <p>No client yet.</p>}
                    <ul>
                        {clients.map((c) => (
                            <li key={c.id}>
                                {c.full_name}: {c.whatsapp_number}
                                {c.email ? `, ${c.email}` : ""}
                                {" "}
                                {c.whatsapp_number.startsWith("+") && (
                                    <a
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

                    <h2>Add a client</h2>
                    <input
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Fullname"
                    />{" "}
                    <input
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        placeholder="WhatsApp number"
                        inputMode="tel"
                    />{" "}
                    <input
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Email (optional)"
                        inputMode="email"
                    />{""}
                    <button onClick={createClient} disabled={!fullName.trim() || !whatsapp.trim()}>
                        Add CLient
                    </button>
                </>
            )}
        </main>
    );
}