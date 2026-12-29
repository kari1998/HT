"use client";

import { url } from "inspector";
import { useCallback, useEffect, useState } from "react";

type Data = {
    studio: string;
    title: string;
    can_reply: boolean;
    status: string | null;
    files: { id: number; name: string; url: string; }[];
};

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export default function ReviewForm({ token }: { token: string }) {
    const [data, setData] = useState<Data  | null>(null);
    const [note, setNote] = useState("");
    const [error, setError] = useState("");
    const url = `${API}/api/public/review/${encodeURIComponent(token)}`;

    const load = useCallback(async () => {
        try {
            const res = await fetch(url);
            if (!res.ok) throw new Error();
            setData(await res.json());
        } catch {
            setError("This review link could not be opened.");
        }
    }, [url]);

    useEffect(() => {
        load();
    }, [load]);

    async function  reply(decision: "approved" | "changes") {
        setError("");
        try {
            const res = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ decision, note }),
            });
            if (!res.ok) {
                const body = await res.json().catch(() => null);
                setError(typeof body?.detail === "string" ? body.detail : "Could not send your reply.");
                return;
            }
            setNote("");
            await load();
        }   catch {
            setError("Could not send your reply. Please try again.");
        }
    }

    if (!data) return <p>{error || "Loading..."}</p>;

    return (
        <div>
            <h1>{data.studio}</h1>
            <h2>Review: {data.title}</h2>
            <ul>
                {data.files.map((f) => (
                    <li key={f.id}>
                        {/^https?:\/\//i.test(f.url) && (
                            <a href={f.url} target="_blank" rel="noopener noreferrer">
                                {f.name}
                            </a>
                        )}
                    </li>
                    ))}
            </ul>
            {data.status === "approved" && <p>You approved this work. Thank you.</p>}
            {data.status === "changes" && <p>Your change request has been sent.</p>}
            {error && <p style={{ color: "red" }}>{error}</p>}
            {data.can_reply && (
             <>
                <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Comments or changes you need"
                    maxLength={1000}
                    rows={4}
                    style={{ width: "100%" }}
                />
                <button onClick={() => reply("approved")}>Approve</button>{" "}
                <button onClick={() => reply("changes")}>Request changes</button>
              </>
            )}
        </div>
    );
}
