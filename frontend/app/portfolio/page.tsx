"use client";

import { useAuth } from "@clerk/nextjs";
import { setFips } from "crypto";
import { title } from "process";
import { useCallback, useEffect, useState } from "react";
import { deserialize } from "v8";

type Studio = { id: number; name: string; role: string };
type Me = { email: string; studios: Studio[] };
type Item = {
    id: number;
    title: string;
    category: string;
    media_url: string;
    description: string | null;
    is_published: boolean;
};

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";;
const EMPTY = { title: "", category: "", media_url: "", description: ""};

export default function PortfolioPage() {
    const { getToken, isLoaded, isSignedIn } = useAuth();
    const [studio, setStudio] = useState<Studio | null>(null);
    const [items, setItems] = useState<Item[]>([]);
    const [form, setForm] = useState(EMPTY);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [ready, setReady] = useState(false);

    const load = useCallback(async () => {
        try {
            const token = await getToken();
            const headers = { Authorization: `Bearer ${token}` };

            const meRes = await fetch(`${API}/api/me`, { headers });
            if (!meRes.ok) throw new Error(`Could not load your account (${meRes.status})`);
            const me: Me = await meRes.json();

            const first = me.studios[0] ?? null;
            setStudio(first);

            if (first) {
                const res = await fetch(`${API}/api/studios/${first.id}/portfolio`, { headers });
                if (!res.ok) throw new Error(`Could not load the portfolio (${res.status})`);
                setItems(await res.json());
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : "Something went wrong");
        } finally {
            setReady(true);
        }
    }, [getToken]);

    useEffect(() => {
        if (isLoaded && isSignedIn) load();
    }, [isLoaded, isSignedIn, load]);

    async function send(method: string, path: string, body?: object) {
        if (!studio) return false;
        setError("");
        setBusy(true);
        try {
            const token = await getToken();
            const res = await fetch(`${API}/api/studios/${studio.id}/portfolio${path}`, {
                method,
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: body ? JSON.stringify(body) : undefined,
            });
            if (!res.ok) {
                const data = await res.json().catch(() => null);
                const detail = data?.detail;
                const message = Array.isArray(detail) ? detail[0]?.msg : detail;
                setError(`${message ?? "Request failed"} (${res.status})`);
                return false;
            }
            await load();
            return true;
        }   catch (e) {
            console.error(e);
            setError("No answer from the backend. Check the backend terminal.");
            return false;
        }   finally {
            setBusy(false);
        }
    }

    function resetForm() {
        setForm(EMPTY);
        setEditingId(null);
    }

    async function save() {
        const body = {
            title: form.title.trim(),
            category: form.category.trim(),
            media_url: form.media_url.trim(),
            description: form.description.trim(),
        };
        const ok =
        editingId === null
            ? await send("POST", "", body)
            : await send("PATCH", `/${editingId}`, body);
        if (ok) resetForm();
    }

    function startEdit(item: Item) {
        setEditingId(item.id);
        setForm({
            title: item.title,
            category: form.category.trim(),
            media_url: form.media_url.trim(),
            description: item.description ?? "",
        });
    }

    async function remove(item: Item) {
        if (!window.confirm(`Delete "${item.title}"? This cannot be undone. `)) return;
        const ok = await send("DELETE", `/${item.id}`);
        if (ok && editingId == item.id) resetForm();
        }

        if (!isLoaded) return <p>Loading...</p>;
        if (!isSignedIn) return <p>You are not signed in.</p>;
        if (!ready) return  <p>Checking...</p>;

        const canEdit = studio?.role === "owner" || studio?.role === "producer";
        const canDelete = studio?.role === "owner";
        const complete = form.title.trim() && form.category.trim() && form.media_url.trim();
        const field = { display: "block", width: "100%", maxWidth: 420, marginBottom: 8, padding: 6 };

        return (
            <main style={{ padding: 40 }}>
                <p>
                    <a href="/">Back to home</a>
                </p>
                <h1>Portfolio</h1>

                {error && <p style={{ color: "red" }}>{error}</p>}

                {!studio ? (
                    <p>You need a studio first. Create one on the home page.</p>
                ) : (
                    <>
                        <p>Studio: {studio.name}</p>

                        {items.length === 0 && <p>No work added yet.</p>}
                        <ul>
                            {items.map((item) => (
                                <li key={item.id} style={{ marginBottom: 8 }}>
                                    <strong>{item.title}</strong> ({item.category}),{" "}
                                    {item.is_published ? "published" : "hidden"}{" "}
                                    {canEdit && (
                                        <>
                                            <button onClick={() => startEdit(item)} disabled={busy}>
                                                Edit
                                            </button>{" "}
                                            <button
                                                onClick={() =>
                                                    send("PATCH", `/${item.id}`, { is_published: !item.is_published })
                                                }
                                                disabled={busy}
                                            >
                                                {item.is_published ? "Hide" : "Publish"}
                                            </button>{" "}
                                        </>
                                    )}
                                    {canDelete && (
                                        <button onClick={() => remove(item)} disabled={busy}>
                                            Delete
                                        </button>
                                    )}
                                </li>
                            ))}
                        </ul>

                        {canEdit && (
                            <>
                                <h2>{editingId === null ? "Add work" : "Edit work"}</h2>
                                <input
                                    style={field}
                                    value={form.title}
                                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                                    placeholder="Title"
                                    maxLength={160}
                                />
                                <input
                                    style={field}
                                    value={form.category}
                                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                                    placeholder="Category, for example Mixing"
                                    maxLength={40}
                                />
                                <input
                                    style={field}
                                    value={form.media_url}
                                    onChange={(e) => setForm({ ...form, media_url: e.target.value })}
                                    placeholder="Media link (https://...)"
                                    maxLength={2000}
                                />
                                <input
                                    style={field}
                                    value={form.description}
                                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                                    placeholder="Description (optional)"
                                    maxLength={2000}
                                />
                                <button onClick={save} disabled={busy || !complete}>
                                    {editingId === null ? "Add work" : "Save changes"}
                                </button>{" "}
                                {editingId !== null && <button onClick={resetForm}>Cancel</button>}
                            </>
                        )}
                    </>
                )}
            </main>
        );
}