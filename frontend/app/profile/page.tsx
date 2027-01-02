"use client";

import { UserProfile, useAuth } from "@clerk/nextjs";
import  { useEffect, useState } from "react";

type Me = { email: string; studios: {id: number; name: string; role: string }[] };

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export default function ProfilePage() {
    const { getToken, isLoaded, isSignedIn } = useAuth();
    const [me, setMe] = useState<Me | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!isLoaded || !isSignedIn) return;
        async function load() {
            try {
                const token = await getToken();
                const res = await fetch(`${API}/api/me`, { headers: { Authorization: `Bearer ${token}` } });
                if (!res.ok) throw new Error();
                setMe(await res.json());
            } catch {
                setError("Could not load your studio details.");
            }
        }
        load();
    }, [!isLoaded, isSignedIn, getToken]);

    if (!isLoaded) return <p className="p-6">Loading...</p>;
    if (!isSignedIn) return <p className="p-6">Please <a href="/">sign in</a>.</p>;

    return (
        <main className="p-4 md:p-8">
            <h1>My profile</h1>
            {error && <p role="alert" className="text-red-700">{error}</p>}
            {me && (
                <section className="mb-6 max-w-xl rounded-xl border border-slate-200 bg-white p-4">
                    <p>Signed in as {me.email}</p>
                    {me.studios.map((s) => (
                        <p key={s.id}>
                            <strong>{s.name}</strong>: {s.role.replace("_", " ")}
                        </p>
                    ))}
                </section>
            )}
            <UserProfile routing="hash" />
        </main>
    );
}