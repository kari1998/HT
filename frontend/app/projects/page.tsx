"use client";
 import { useAuth } from "@clerk/nextjs";
 import { useCallback, useEffect, useState } from "react";
 import PaymentsPanel from "./payments-panel";
 import WhatsAppButton from "./whatsapp-button";
 import FilesPanel from "./file_panel";
 import DetailsPanel from "./details_panel";
 import QuoteForm from "./quote_form";

 type Studio = { id: number; name: string; role: string };
 type Me = { email: string; studios: Studio[] };
 type Client = { id: number; full_name: string; whatsapp_number: string };
 type Pkg = { id: number; name: string; price_cents: number };
 type Project = {
    id: number;
    title: string;
    stage: string;
    client_id: number;
    client_name: string | null;
    package_name: string | null;
    price_cents: number | null;
    deposit_cents: number | null;
    inquiry_details: string | null;
    scope_of_work: string | null;
 };

 const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";
 
 const STAGES = [
    { key: "inquiry", label: "Inquiry" },
    { key: "scope", label: "Scope of work" },
    { key: "quote", label: "Quote" },
    { key: "deposit", label: "50% deposit" },
    { key: "work", label: "Work" },
    { key: "review", label: "Client review" },
    { key: "balance", label: "Balance" },
    { key: "done", label: "Done" },
 ];

 const CAN_EDIT = ["owner", "producer", "client_manager"];
 const CAN_VIEW_PAYMENTS = ["owner", "finance", "client_manager"];
 const CAN_RECORD_PAYMENTS = ["owner", "finance"];

 function kes(cents: number | null) {
    if (cents === null) return "not set";
    return `KES ${(cents / 100).toLocaleString()}`;
 }

 async function errorText(res: Response, fallback: string) {
    try {
        const data = await res.json();
        if (typeof data.detail === "string") return data.detail;
    } catch {

    }
    return `${fallback} (${res.status})`;
 }
 export default function ProjectPage() {
    const { getToken, isLoaded, isSignedIn } = useAuth();
    const [studio, setStudio] = useState<Studio | null>(null);
    const [projects, setProjects] = useState<Project[]>([]);
    const [clients, setClients] = useState<Client[]>([]);
    const [packages, setPackages] = useState<Pkg[]>([]);
    const [title, setTitle] = useState("");
    const [clientId, setclientId] = useState("");
    const [packageId, setPackageId] = useState("");
    const [error, setError] = useState("");
    const [ready, setReady] = useState(false);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [filesId, setFilesId] = useState<number | null>(null);
    const [detailsId, setDetailsId] = useState<number | null>(null);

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
                const base = `${API}/api/studios/${first.id}`;

                const projRes = await fetch(`${base}/projects`, { headers });
                if (!projRes.ok) throw new Error(await errorText(projRes, "Could not load projects"));
                setProjects(await projRes.json());

                if (CAN_EDIT.includes(first.role)) {
                    const clientRes = await fetch(`${base}/clients`, { headers });
                    if (!clientRes.ok) throw new Error(await errorText(clientRes, "Could not load projects"));
                    setClients(await clientRes.json());

                    const pkgRes = await fetch(`${base}/packages`, { headers });
                    if (!pkgRes.ok) throw new Error(await errorText(pkgRes, "Could not load projects"));
                    setPackages(await pkgRes.json());
                }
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

    async function createProject() {
        if (!studio) return;
        setError("");

        try {
            const token = await getToken();
            const res = await fetch(`${API}/api/studios/${studio.id}/projects`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    title: title.trim(),
                    client_id: Number(clientId),
                    package_id: Number(packageId),
                }),
            });

            if (!res.ok) {
                setError(await errorText(res, "Could not add the project"));
                return;
            }

            setTitle("");
            setclientId("");
            setPackageId("");
            await load();
        }   catch (e) {
            console.error(e);
            setError("The request failed. Check the backend terminal for a red error block.");
        }
    }

    async function  moveStage(p: Project, stage: string) {
        if (!studio) return;
        setError("");

        try{
            const token = await getToken();
            const res = await fetch(
                `${API}/api/studios/${studio.id}/projects/${p.id}/stage`,
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ stage }),
                }
            );

            if (!res.ok) {
                setError(await errorText(res, "Could not move the roject"));
                return;
            }
            
            await load();
        }   catch (e) {
            setError("The requested failed. Check the backend terminal for a red error block.");
        }
    }

    if (!isLoaded) return <p>Loading...</p>;
    if (!isSignedIn) return <p>You are not signed in.</p>;
    if (!ready) return <p>Checking...</p>;

    const canEdit = studio ? CAN_EDIT.includes(studio.role) : false;
    const canViewPayments = studio ? CAN_VIEW_PAYMENTS.includes(studio.role) : false;
    const canRecordPayments = studio ? CAN_RECORD_PAYMENTS.includes(studio.role) : false;
    const selected = projects.find((p) => p.id === selectedId) ?? null;

    return (
        <main style={{ padding: 40 }}>
            <p>
                <a href="/">Back to home</a>
            </p>
            <h1>Projects</h1>

            {error && <p style={{ color: "red" }}>{error}</p>}

            {!studio ? (
                <p>You need a studio first. Create one on the home page.</p>
            ) : (
                <>
                    <p>Studio: {studio.name}</p>

                    <div
                        style={{
                            display: "flex",
                            gap: 12,
                            overflowX: "auto",
                            alignItems: "flex-start",
                            paddingBottom: 12,
                        }}
                    >
                        {STAGES.map((s, i) => {
                            const inStage = projects.filter((p) => p.stage === s.key);
                            return (
                                <div
                                key={s.key}
                                style={{
                                    minWidth: 210,
                                    background: "#f1f1f1",
                                    color: "#111",
                                    padding: 10,
                                    borderRadius: 6,
                                }}
                            >
                                <h3 style={{marginTop: 0}}>
                                    {s.label} ({inStage.length})
                                </h3>
                                {inStage.map((p) => (
                                    <div
                                    key={p.id}
                                    style={{
                                        background: "#fff",
                                        color: "#111",
                                        padding: 8,
                                        borderRadius: 6,
                                        marginBottom: 8,
                                    }}
                                >
                                    <strong>{p.title}</strong>
                                    <div><button onClick={() => setDetailsId(p.id)}>Details</button></div>
                                    <div><button onClick={() => setFilesId(p.id)}>Files</button></div>
                                    <div>Client: {p.client_name ?? "unknown"}</div>
                                    <div>Package: {p.package_name ?? "unknown"}</div>
                            {canViewPayments && (
                                <>
                                    <div>Price: {kes(p.price_cents)}</div>
                                    <div>Deposit: {kes(p.deposit_cents)}</div>
                                    {(studio.role === "owner" || studio.role === "client_manager") &&
                                        ["inquiry", "scope", "quote"].includes(p.stage) && (
                                        <QuoteForm studioId={studio.id} projectId={p.id} onSaved={load} />
                                    )}
                                </>
                            )}
                                    {(studio.role === "owner" || studio.role === "client_manager") && (
                                        <WhatsAppButton
                                            studioId={studio.id}
                                            studioName={studio.name}
                                            project={p}
                                            number={clients.find((c) => c.id === p.client_id)?.whatsapp_number}
                                            refresh={selectedId}
                                        />
                                    )}
                                    {canEdit && (
                                        <div style={{ marginTop: 6 }}>
                                        <button
                                            onClick={() => moveStage(p, STAGES[i - 1].key)}
                                            disabled={i === 0}
                                        >
                                            Back
                                        </button>{" "}
                                        <button
                                            onClick={() => moveStage(p, STAGES[i + 1].key)}
                                            disabled={i === STAGES.length - 1}
                                        >
                                            Next
                                        </button>
                                    </div>
                            )}

                            {canViewPayments && (
                                <div style={{ marginTop: 6 }}>
                                    <button onClick={() => setSelectedId(p.id)}>Payments</button>
                                </div>
                            )}
                        </div>
                        ))}
                    </div>
                );
                })}
            </div>

            {studio && projects.filter((p) => p.id === detailsId).map((p) => (
                <DetailsPanel
                    key={p.id}
                    studioId={studio.id}
                    project={p}
                    canEdit={canEdit}
                    onSaved={load}
                    onClose={() => setDetailsId(null)}
                />
            ))}

            {studio && projects.filter((p) => p.id === filesId).map((p) => (
                <FilesPanel
                    key={p.id}
                    studioId={studio.id}
                    projectId={p.id}
                    projectTitle={p.title}
                    role={studio.role}
                    onClose={() => setFilesId(null)}
                />
            ))}

            {selected && studio && canViewPayments && (
                <PaymentsPanel
                    key={selected.id}
                    studioId={studio.id}
                    projectId={selected.id}
                    projectTitle={selected.title}
                    canRecord={canRecordPayments}
                    onClose={() => setSelectedId(null)}
                />
            )}

            {canEdit && (
                <>
                    <h2>Add a project</h2>
                    <input
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Project title"
                    />{" "}
                    <select value={clientId} onChange={(e) => setclientId(e.target.value)}>
                        <option value="">Choose client</option>
                        {clients.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.full_name}
                            </option>
                        ))}
                    </select>{" "}
                    <select value={packageId} onChange={(e) => setPackageId(e.target.value)}>
                        <option value="">Choose package</option>
                        {packages.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.name}
                            </option>
                        ))}
                    </select>{" "}
                    <button
                        onClick={createProject}
                        disabled={!title.trim() || !clientId || !packageId}
                    >
                        Add project
                    </button>
                    
                </>
            )}
            </>
        )}
        </main>
    );
 }