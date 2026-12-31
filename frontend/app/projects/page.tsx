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
type Panel = "details" | "files" | "payments" | null;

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

// Styles for buttons that should not be solid blue.
const OUTLINE = "bg-white text-blue-700 hover:bg-blue-50";

function kes(cents: number | null) {
  if (cents === null) return "not set";
  return `KES ${(cents / 100).toLocaleString()}`;
}

async function errorText(res: Response, fallback: string) {
  try {
    const data = await res.json();
    if (typeof data.detail === "string") return data.detail;
  } catch {}
  return `${fallback} (${res.status})`;
}

export default function ProjectPage() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const [studio, setStudio] = useState<Studio | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [packages, setPackages] = useState<Pkg[]>([]);
  const [title, setTitle] = useState("");
  const [clientId, setClientId] = useState("");
  const [packageId, setPackageId] = useState("");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [stageKey, setStageKey] = useState("inquiry");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [panel, setPanel] = useState<Panel>(null);

  const load = useCallback(async () => {
    try {
      const headers = { Authorization: `Bearer ${await getToken()}` };
      const meRes = await fetch(`${API}/api/me`, { headers });
      if (!meRes.ok) throw new Error(await errorText(meRes, "Could not load your account"));
      const me: Me = await meRes.json();
      const first = me.studios[0] ?? null;
      setStudio(first);
      if (!first) return;

      const base = `${API}/api/studios/${first.id}`;
      const get = async (path: string, what: string) => {
        const res = await fetch(`${base}/${path}`, { headers });
        if (!res.ok) throw new Error(await errorText(res, `Could not load ${what}`));
        return res.json();
      };
      setProjects(await get("projects", "projects"));
      if (CAN_EDIT.includes(first.role)) {
        setClients(await get("clients", "clients"));
        setPackages(await get("packages", "packages"));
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

  async function send(path: string, method: string, body: object, fallback: string) {
    if (!studio) return false;
    setError("");
    try {
      const res = await fetch(`${API}/api/studios/${studio.id}/${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${await getToken()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        setError(await errorText(res, fallback));
        return false;
      }
      await load();
      return true;
    } catch (e) {
      console.error(e);
      setError("The request failed. Check the backend terminal.");
      return false;
    }
  }

  async function createProject() {
    const body = { title: title.trim(), client_id: Number(clientId), package_id: Number(packageId) };
    if (await send("projects", "POST", body, "Could not add the project")) {
      setTitle("");
      setClientId("");
      setPackageId("");
      setStageKey("inquiry");
    }
  }

  function openProject(id: number | null) {
    setOpenId(id);
    setPanel(null);
  }

  if (!isLoaded) return <p>Loading...</p>;
  if (!isSignedIn) return <p>You are not signed in.</p>;
  if (!ready) return <p>Checking...</p>;

  if (!studio) {
    return (
      <main className="p-4 md:p-8">
        <h1>Projects</h1>
        {error ? <p className="text-red-600">{error}</p> : <p>Create a studio on the home page first.</p>}
      </main>
    );
  }

  const canEdit = CAN_EDIT.includes(studio.role);
  const canViewPayments = CAN_VIEW_PAYMENTS.includes(studio.role);
  const canRecordPayments = CAN_RECORD_PAYMENTS.includes(studio.role);
  const canQuote = studio.role === "owner" || studio.role === "client_manager";

  const term = search.trim().toLowerCase();
  const visible = projects.filter((p) =>
    term
      ? `${p.title} ${p.client_name ?? ""}`.toLowerCase().includes(term)
      : p.stage === stageKey
  );
  const open = projects.find((p) => p.id === openId) ?? null;
  const index = open ? STAGES.findIndex((s) => s.key === open.stage) : -1;
  const previous = STAGES[index - 1];
  const next = STAGES[index + 1];

  return (
    <main className="min-w-0 flex-1 p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1>Projects</h1>
          <p className="text-sm text-slate-500">{studio.name}</p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search project or client"
        />
      </div>

      {error && <p className="text-red-600">{error}</p>}

      {canEdit && (
        <details className="my-3">
          <summary className="cursor-pointer font-semibold text-blue-700">Add a project</summary>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Project title" />
            <select value={clientId} onChange={(e) => setClientId(e.target.value)}>
              <option value="">Choose client</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>{c.full_name}</option>
              ))}
            </select>
            <select value={packageId} onChange={(e) => setPackageId(e.target.value)}>
              <option value="">Choose package</option>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <button onClick={createProject} disabled={!title.trim() || !clientId || !packageId}>
              Add project
            </button>
          </div>
        </details>
      )}

      <div className="my-4 flex gap-2 overflow-x-auto pb-2">
        {STAGES.map((s) => (
          <button
            key={s.key}
            className={`shrink-0 whitespace-nowrap ${!term && stageKey === s.key ? "" : OUTLINE}`}
            onClick={() => {
              setStageKey(s.key);
              setSearch("");
              openProject(null);
            }}
          >
            {s.label} ({projects.filter((p) => p.stage === s.key).length})
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">
          {visible.length === 0 && (
            <p className="text-slate-500">{term ? "No matching projects." : "No projects in this stage."}</p>
          )}
          {visible.map((p) => (
            <button
              key={p.id}
              onClick={() => openProject(p.id)}
              className={`mb-2 flex w-full items-center justify-between gap-3 border-slate-200 p-3 text-left text-slate-900 hover:bg-blue-50 ${
                p.id === openId ? "border-blue-600 bg-blue-50" : "bg-white"
              }`}
            >
              <span>
                <span className="block font-semibold">{p.title}</span>
                <span className="block text-sm font-normal text-slate-500">
                  {p.client_name ?? "unknown"}
                  {term ? ` · ${STAGES.find((s) => s.key === p.stage)?.label}` : ""}
                </span>
              </span>
              {canViewPayments && <span className="shrink-0 text-sm">{kes(p.price_cents)}</span>}
            </button>
          ))}
        </div>

        {open && (
          <aside key={open.id} className="rounded-lg border border-slate-200 bg-white p-4 lg:w-96">
            <div className="flex items-start justify-between gap-2">
              <h2 className="mt-0">{open.title}</h2>
              <button className={OUTLINE} onClick={() => openProject(null)}>Close</button>
            </div>
            <p>Client: {open.client_name ?? "unknown"}</p>
            <p>Package: {open.package_name ?? "unknown"}</p>
            {canViewPayments && (
              <>
                <p>Price: {kes(open.price_cents)}</p>
                <p>Deposit: {kes(open.deposit_cents)}</p>
              </>
            )}

            {canQuote && ["inquiry", "scope", "quote"].includes(open.stage) && (
              <QuoteForm studioId={studio.id} projectId={open.id} onSaved={load} />
            )}
            {canQuote && (
              <WhatsAppButton
                studioId={studio.id}
                studioName={studio.name}
                project={open}
                number={clients.find((c) => c.id === open.client_id)?.whatsapp_number}
                refresh={panel === "payments" ? open.id : null}
              />
            )}

            {canEdit && (
              <div className="my-3 flex flex-wrap gap-2">
                {previous && (
                  <button className={OUTLINE} onClick={() => send(`projects/${open.id}/stage`, "PATCH", { stage: previous.key }, "Could not move the project")}>
                    Back to {previous.label}
                  </button>
                )}
                {next && (
                  <button onClick={() => send(`projects/${open.id}/stage`, "PATCH", { stage: next.key }, "Could not move the project")}>
                    Move to {next.label}
                  </button>
                )}
              </div>
            )}

            <div className="my-3 flex flex-wrap gap-2">
              <button className={panel === "details" ? "" : OUTLINE} onClick={() => setPanel("details")}>Details</button>
              <button className={panel === "files" ? "" : OUTLINE} onClick={() => setPanel("files")}>Files</button>
              {canViewPayments && (
                <button className={panel === "payments" ? "" : OUTLINE} onClick={() => setPanel("payments")}>Payments</button>
              )}
            </div>

            {panel === "details" && (
              <DetailsPanel studioId={studio.id} project={open} canEdit={canEdit} onSaved={load} onClose={() => setPanel(null)} />
            )}
            {panel === "files" && (
              <FilesPanel studioId={studio.id} projectId={open.id} projectTitle={open.title} role={studio.role} onClose={() => setPanel(null)} />
            )}
            {panel === "payments" && canViewPayments && (
              <PaymentsPanel studioId={studio.id} projectId={open.id} projectTitle={open.title} canRecord={canRecordPayments} onClose={() => setPanel(null)} />
            )}
          </aside>
        )}
      </div>
    </main>
  );
}