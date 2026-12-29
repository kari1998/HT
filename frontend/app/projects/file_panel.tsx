"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";
import ReviewLink from "./review-link";

type Item = {id: number; name: string; url: string };

type Props = {
    studioId: number;
    projectId: number;
    projectTitle: string;
    role: string;
    onClose: () => void;
};

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export default function FilesPanel({ studioId, projectId, projectTitle, role, onClose }: Props) {
    const { getToken } = useAuth();
    const [items, setItems] = useState<Item[]>([]);
    const [name, setName] = useState("");
    const [url, setUrl] = useState("");
    const [error, setError] = useState("");

    const canAdd = ["owner", "producer", "editor", "client_manager"].includes(role);
    const canDelete = ["owner", "producer"].includes(role);

    const call = useCallback(
        async (path: string, method = "GET", body?: object) => {
            const token = await getToken();
            const res = await fetch(
                `${API}/api/studios/${studioId}/projects/${projectId}/files${path}`,
                {method,
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                    body: body ? JSON.stringify(body) : undefined,
                }
            );
            const data = await res.json().catch(() => null);
            if (!res.ok) {
                const detail = typeof data?.detail === "string" ? data.detail : "Request failed";
                throw new Error(`${detail} (${res.status})`);
            }
            return data;
        },
        [getToken, studioId, projectId]
    );

    const load = useCallback(async () => {
        try {
            setItems(await call(""));
        } catch (e) {
            setError(e instanceof Error ? e.message : "Something went wrong");
        }
    }, [call]);

    useEffect(() => {
        load();
    }, [load]);

    async function change(path: string, method: string, body?: object) {
        setError("");
        try {
            await call(path, method, body);
            await load();
            return true;
        }   catch (e) {
            setError(e instanceof Error ? e.message : "Something went wrong");
            return false;
        }
    }

    async function add() {
        if (await change("", "POST", { name, url })) {
            setName("");
            setUrl("");
        }
    }

    return (
        <section style={{ marginTop: 16, padding: 12, border: "1px solid #888", borderRadius: 6 }}>
            <h2>Files: {projectTitle}</h2>
            <button onClick={onClose}>Close</button>
            {error && <p style={{ color: "red" }}>{error}</p>}
            {items.length === 0 && <p>No files yet.</p>}
            <ul>
                {items.map((f) => (
                    <li key={f.id}>
                        <a href={f.url} target="_blank" rel="noopener noreferrer">
                            {f.name}
                        </a>{" "}
                        {canDelete && (
                            <button
                                onClick={() => {
                                    if (window.confirm(`Remove ${f.name}?`)) change(`/${f.id}`, "DELETE");
                                }}
                            >
                                Remove
                            </button>
                        )}
                    </li>
                ))}

            </ul>
            {canAdd && (
                <>
                    <input value={name} onChange={(e) => setName(e.target.value)} placeholder="File name" />{" "}
                    <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." />{" "}
                    <button onClick={add} disabled={!name.trim() || !url.trim()}>
                        Add link
                    </button>
                </>
            )}
            {canDelete || role === "clien_manager" ? <ReviewLink studioId={studioId} projectId={projectId} /> : null}
        </section>
    );
}