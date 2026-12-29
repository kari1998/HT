"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";

type Studio = { id: number; name: string; role: string };
type Me = { studios: Studio[] };
type Person = { id: number; email: string | null; role: string };
type Team = { members: Person[]; invites: Person[] };

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";
const ROLES = ["producer", "editor", "client_manager", "finance"];

export default function TeamPage() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const [studio, setStudio] = useState<Studio | null>(null);
  const [team, setTeam] = useState<Team>({ members: [], invites: [] });
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  // Calls the backend with the login token and throws a readable error if it fails.
  const call = useCallback(
    async (path: string, method = "GET", body?: object) => {
      const token = await getToken();
      const res = await fetch(`${API}/api${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const detail = typeof data?.detail === "string" ? data.detail : "Request failed";
        throw new Error(`${detail} (${res.status})`);
      }
      return data;
    },
    [getToken]
  );

  const load = useCallback(async () => {
    try {
      const me: Me = await call("/me");
      const first = me.studios[0] ?? null;
      setStudio(first);
      if (first?.role === "owner") setTeam(await call(`/studios/${first.id}/team`));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setReady(true);
    }
  }, [call]);

  useEffect(() => {
    if (isLoaded && isSignedIn) load();
  }, [isLoaded, isSignedIn, load]);

  async function change(path: string, method: string, body?: object) {
    if (!studio) return false;
    setError("");
    try {
      await call(`/studios/${studio.id}/team${path}`, method, body);
      await load();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      return false;
    }
  }

  async function add() {
    if (await change("", "POST", { email: email.trim(), role })) setEmail("");
  }

  if (!isLoaded) return <p>Loading...</p>;
  if (!isSignedIn) return <p>You are not signed in.</p>;
  if (!ready) return <p>Checking...</p>;

  return (
    <main style={{ padding: 40 }}>
      <p>
        <a href="/">Back to home</a>
      </p>
      <h1>Team</h1>
      {error && <p style={{ color: "red" }}>{error}</p>}

      {studio?.role !== "owner" ? (
        <p>Only a studio owner can manage the team.</p>
      ) : (
        <>
          <h2>Members</h2>
          <ul>
            {team.members.map((m) => (
              <li key={m.id}>
                {m.email}{" "}
                {m.role === "owner" ? (
                  "(owner)"
                ) : (
                  <>
                    <select
                      value={m.role}
                      onChange={(e) =>
                        change(`/members/${m.id}`, "PATCH", { role: e.target.value })
                      }
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>{" "}
                    <button
                      onClick={() => {
                        if (window.confirm(`Remove ${m.email}?`)) {
                          change(`/members/${m.id}`, "DELETE");
                        }
                      }}
                    >
                      Remove
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>

          <h2>Waiting to sign up</h2>
          {team.invites.length === 0 && <p>No pending invitations.</p>}
          <ul>
            {team.invites.map((v) => (
              <li key={v.id}>
                {v.email} ({v.role}){" "}
                <button onClick={() => change(`/invites/${v.id}`, "DELETE")}>Cancel</button>
              </li>
            ))}
          </ul>

          <h2>Add someone</h2>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
          />{" "}
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>{" "}
          <button onClick={add} disabled={!email.trim()}>
            Add
          </button>
        </>
      )}
    </main>
  );
}