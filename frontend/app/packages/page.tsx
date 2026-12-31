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
           if (!isLoaded) return <p className="text-slate-600">Loading...</p>; // UPDATED: className added
    if (!isSignedIn) return <p>You are not signed in.</p>;
    if (!ready) return <p className="text-slate-600">Checking...</p>; // UPDATED: className added

    return (
        // UPDATED: <main style={{ padding: 40 }}> is now this div, the sidebar handles the page edges
        <div className="mx-auto max-w-4xl">
            {/* UPDATED: the "Back to home" link is removed, the sidebar does that job */}
            <h1>Packages</h1>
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
                    {packages.length === 0 && (
                        // UPDATED: className added
                        <p className="text-slate-600">No packages yet.</p>
                    )}
                    <ul>
                        {packages.map((p) => (
                            // UPDATED: each package is now a card with the name left and the price right
                            <li
                                key={p.id}
                                className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                            >
                                {/* UPDATED: name, and the description if there is one */}
                                <div>
                                    <p className="mb-0 font-semibold">{p.name}</p>
                                    {p.description && (
                                        <p className="mb-0 text-sm text-slate-600">{p.description}</p>
                                    )}
                                </div>
                                {/* UPDATED: price and revisions, with a small blue pill */}
                                <div className="flex items-center gap-3 text-sm">
                                    {p.price_cents !== null && (
                                        <span className="font-semibold">
                                            KES {(p.price_cents / 100).toLocaleString()}
                                        </span>
                                    )}
                                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-700">
                                        {p.revision_limit}{" "}
                                        {p.revision_limit === 1 ? "revision" : "revisions"}
                                    </span>
                                </div>
                            </li>
                        ))}
                    </ul>

                    {studio.role === "owner" && (
                        // UPDATED: the form now sits inside a white card
                        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
                            {/* UPDATED: heading fixed, it said "Add  package" with two spaces */}
                            <h2 className="mt-0">Add a package</h2>
                            {/* UPDATED: the two boxes now have labels and sit in a grid */}
                            <div className="grid gap-3 sm:grid-cols-2">
                                <label className="grid gap-1 text-sm font-medium">
                                    Package name
                                    <input
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="e.g. Basic Mix"
                                    />
                                </label>
                                <label className="grid gap-1 text-sm font-medium">
                                    Price in KES
                                    <input
                                        value={price}
                                        onChange={(e) => setPrice(e.target.value)}
                                        placeholder="e.g. 5000"
                                        inputMode="decimal"
                                    />
                                </label>
                            </div>
                            {/* UPDATED: the button sits in its own row */}
                            <div className="mt-3">
                                <button
                                    onClick={createPackage}
                                    disabled={!name.trim() || !price.trim()}
                                >
                                    Add package
                                </button>
                            </div>
                        </section>
                    )}
                </>
            )}
        </div>
    );
}
