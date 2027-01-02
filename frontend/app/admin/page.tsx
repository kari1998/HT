"use client";

import { SignIn, UserButton, useAuth, useClerk, useUser } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";

type Studio = { id: number; name: string; owners: string[] };

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export default function AdminPage() {
    const { getToken, isLoaded, isSignedIn } = useAuth();
    const [studios, setStudios] = useState<Studio[] | null>(null);
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [ownerEmails, setOwnerEmails] =useState<Record<number, string>>({});
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const [denied, setDenied] = useState(false);
    const { signOut } = useClerk();
    const { user } = useUser();

    const call = useCallback(
        async (path: string, body?: object) => {
            const token = await getToken();
            const res = await fetch(`${API}/api/admin${path}`, {
                method: body ? "POST" : "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
                body: body ? JSON.stringify(body) : undefined,
            });
            const data = await res.json().catch(() => null);
            if (!res.ok) {
                const detail = typeof data?.detail === "string" ? data.detail : "Request failed";
                throw new Error(`${detail} (${res.status})`);
            }
            return data;
        },
        [getToken]
    );

    const load = useCallback(async () => {
        try {
            setStudios(await call("/studios"));
        } catch (e) {
            setMessage(e instanceof Error ? e.message : "Something went wrong");
        }
    }, [call]);

    useEffect(() => {
        if (isLoaded && isSignedIn) load();
    }, [isLoaded, isSignedIn, load]);

    async function submit(path: string, body: object) {
        setBusy(true);
        setMessage("Saving...");
        try {
            const result = await call(path, body);
            await load();
            setMessage(result.emailed ? "Saved and emailed." : "Saved, but the email was not sent.");
            return true;
            } catch (e) {
                setMessage(e instanceof Error ? e.message : "Something went wrong");
                return false;
            } finally {
                setBusy(false);
            }
    }

    async function create() {
        if (await submit("/studios", { name, owner_email: email })) {
            setName("");
            setEmail("");
        }
    }

    if (!isLoaded) return <p className="p-6">Loading...</p>;
    if (!isSignedIn) {
        return (
            <main className="flex flex-col items-center p-6">
                <h1>HT Admin sign in</h1>
                <SignIn routing="hash" forceRedirectUrl="/admin" />
            </main>
        );
    }
    if (denied) {
        return (
            <main className="mx-auto max-w-md p-6">
                <h1>Admin sign in needed</h1>
                <p>You are signed in as {user?.primaryEmailAddress?.emailAddress}, which is not an admin account.</p>
                <button onClick={() => signOut({ redirectUrl: "/admin" })}>Sign in with the admin account</button>
            </main>
        );
    }

    return (
        <main className="mx-auto max-w-3xl p- md:p-8">
            <div className="flex items-center justify-between">
                <h1>HT Admin</h1>
                <UserButton />
            </div>
            {message && <p role="status">{message}</p>}
            {studios === null ? (
                !message && <p>Loading...</p>
            ) : (
                <>
                    <section className="rounded-xl border border-slate-200 bg-white p-4">
                        <h2 className="mt-0!">New studio</h2>
                        <label className="block">
                            Studio name
                            <input className="block w-full" value={name} onChange={(e) => setName(e.target.value)} />
                        </label>
                        <label className="block">
                            Owner Email
                            <input className="block w-full" type="email"  value={email} onChange={(e) => setEmail(e.target.value)} />
                        </label>
                        <button onClick={create} disabled={busy || !name.trim() || !email.trim()}>
                            Create studio
                        </button>
                    </section>

                    <h2>Studios ({studios.length})</h2>
                    <ul>
                        {studios.map((s) => (
                            <li key={s.id}>
                                <strong>{s.name}</strong>
                                <p>Owners: {s.owners.join(", ") || "none"}</p>
                                <input
                                    type="email"
                                    aria-label={`New owner email for ${s.name}`}
                                    placeholder="Another owner's email"
                                    value={ownerEmails[s.id] ?? ""}
                                    onChange={(e) => setOwnerEmails({ ...ownerEmails, [s.id]: e.target.value })}
                                />{" "}
                                <button
                                 disabled={busy || !ownerEmails[s.id]?.trim()}
                                 onClick={async () => {
                                    if (await submit(`/studio/${s.id}/owners`, { owner_email: ownerEmails[s.id] })) {
                                        setOwnerEmails({ ...ownerEmails, [s.id]: "" });
                                 }
                                }}
                            >
                                Assign owner
                            </button>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </main>
    );
}