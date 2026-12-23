"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";

type Studio = { id: number; name: string; role: string };
type Me = { email: string; studios: Studio[] };

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";;

export default function WhoAMI() {
    const { getToken, isLoaded, isSignedIn } = useAuth();
    const [data, setData] = useState<Me | null>(null);
    const [name, setName] = useState("");
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        const token = await getToken();
        const res = await fetch(`${API}/api/me`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        setData(await res.json());
    }, [getToken]);

    useEffect(() => {
        if (isLoaded && isSignedIn) {
            load();
        }
    }, [isLoaded, isSignedIn, load]);

    async function createStudio() {
        setError("");
        try {
            const token = await getToken();
            const res = await fetch(`${API}/api/studios`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ name }),
            });
            if (!res.ok) {
                setError(`Could not create the studio (${res.status})`);
                return;
            }
            setName("");
            await load();
        } catch (e) {
            console.error(e);
            setError("The request failed. Check the backend terminal for a red error error block.");
        }   
    }
    
    if (!isLoaded) return <p>Loading...</p>;
    if (!isSignedIn) return <p>You are not signed in.</p>;
    if (!data) return <p>Checking...</p>;

    return (
        <div>
            <p>Signed in as {data.email}</p>
            <h2>Your studios</h2>
            {error && <p style={{color: "red"}}>{error}</p>}
            {data.studios.length === 0 && <p>No studio yet.</p>}
            <ul>
                {data.studios.map((s) => (
                    <li key={s.id}>
                        {s.name} ({s.role})
                    </li>
                ))}
            </ul>
            <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Studio name"
            />
            <button onClick={createStudio} disabled={!name.trim()}>
                Create studio
            </button>
        </div>
    );
}