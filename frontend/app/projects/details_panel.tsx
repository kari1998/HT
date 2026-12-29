"use client";
import { useAuth } from "@clerk/nextjs";
import { useState } from "react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";
const box = { display: "block", width: "100%", border: "1px solid #888", padding: 8, marginBottom: 8 };

type Props = {
    studioId: number;
    project: { id: number; title: string; inquiry_details: string | null; scope_of_work: string | null };
    canEdit: boolean;
    onSaved: () => Promise<void>;
    onClose: () => void;
};

export default function DetailsPanel({ studioId, project, canEdit, onSaved, onClose }: Props) {
    const { getToken } = useAuth();
    const [inquiry, setInquiry] = useState(project.inquiry_details ?? "");
    const [scope, setScope] = useState(project.scope_of_work ?? "");
    const [message, setMessage] = useState("");

    async function save() {
        setMessage("Saving...");
        try {
            const token = await getToken();
            const res = await fetch(`${API}/api/studios/${studioId}/projects/${project.id}/details`, {
                method: "PATCH",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
                body: JSON.stringify({ inquiry_details: inquiry, scope_of_work: scope }),
            });
            if (!res.ok) {
                setMessage(`Could not save (${res.status})`);
                return;
            }
            await onSaved();
            setMessage("Saved");
        } catch {
            setMessage("The request failed. Check the backend terminal.");
        }
    }

    return (
        <section style={{ marginTop: 16, maxWidth: 600 }}>
            <h2>Details: {project.title}</h2>
            <label>Inquiry details
                <textarea rows={4} style={box} value={inquiry} readOnly={!canEdit} onChange={(e) => setInquiry(e.target.value)} />
            </label>
            <label>Scope of work
                <textarea rows={4} style={box} value={scope} readOnly={!canEdit} onChange={(e) => setScope(e.target.value)} />
            </label>
            {canEdit && <button onClick={save}>Save</button>}{" "}
            <button onClick={onClose}>Close</button>
            <p>{message}</p>
        </section>
    );
}