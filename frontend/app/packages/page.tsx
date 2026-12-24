"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";

type Studio = { id: number; name: string; role: string };
type Me = { email: string; studios: Studio[] };
type Pkg = {
    id: number;
    name: string;
    description: string | null;
    price_cents: number | null;
    revision_limit: number;
};

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";;

export default function PackagesPage() {
    const {getToken, isLoaded, isSignedIn } = useAuth();
    const [studio, setStudio] = useState<Studio | null>(null);
    const [packages, setPackages] = useState<Pkg[]>([]);
    const [name, setName] = useState("");
    const [price, setPrice] = useState("");
    const [error, setError] = useState("");
    const [ready, setReady] = useState(false);

    const load = useCallback(async () => {
        try {
            const token = await getToken();
            const headers = { Authorization: `Bearer ${token}` };

            const meRes = await fetch(`${API}/api/me`, {headers });
            if (!meRes.ok) throw new Error(`Could not load your account (${meRes.status})`);
            const me: Me = await meRes.json();

            const first = me.studios[0] ?? null;
            setStudio(first);

            if (first) {
                const res = await fetch(`${API}/api/studios/${first.id}/packages`, { headers });
                if (!res.ok) throw new Error(`Could not load packages (${res.status})`);
                setPackages(await res.json());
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

    async function createPackage() {
        if (!studio) return;
        setError("");

        const priceKes = Number(price);
        if (!name.trim() || !Number.isFinite(priceKes) || priceKes < 0) {
            setError("Enter a package name and a valid price.");
            return;
        }

        try {
            const token = await getToken();
            const res = await fetch(`${API}/api/studios/${studio.id}/packages`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    name: name.trim(),
                    price_cents: Math.round(priceKes * 100),
                }),
            });
            
            if (!res.ok) {
                setError(`Could not create the package (${res.status})`);
                return;
            }

            setName("");
            setPrice("");
            await load();
        } catch (e) {
            console.error(e);
            setError(
                "The request failed before getting an answer. Check the backed terminal for a red error block."
            );
        }  
    }

    if (!isLoaded) return <p>Loading...</p>;
    if (!isSignedIn) return <p>You are not signed in.</p>;
    if (!ready) return <p>Checking...</p>;

    return (
        <main style={{ padding: 40}}>
            <p>
                <a href="/">Back to home</a>
            </p>
            <h1>Packages</h1>

            {error && <p style={{ color: "red" }}>{error}</p>}

            {!studio ? (
                <p>You need a studio first. Create one on the home page.</p>
            ) : (
                <>
                    <p>Studio: {studio.name}</p>

                    {packages.length === 0 && <p>No packages yet.</p>}
                    <ul>
                        {packages.map((p) => (
                            <li key={p.id}>
                                {p.name}
                                {p.price_cents !== null && `: KES ${(p.price_cents / 100).toLocaleString()}`}
                                {" "}({p.revision_limit} revisions)
                            </li>
                        ))}
                    </ul>
                    {studio.role === "owner" && (<>

                    <h2>Add  package</h2>
                    <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Package name"
                    />{" "}
                    <input
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        placeholder="Price in KES"
                        inputMode="decimal"
                    />{" "}
                    <button onClick={createPackage} disabled={!name.trim() || !price.trim()}>
                        Add package
                    </button>
                    </>)}
                </>
            )}
        </main>
    );
}