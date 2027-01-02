"use client";

import  { SignIn, useAuth, useClerk, useUser } from "@clerk/nextjs";
import { Sign } from "crypto";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export default function Home() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const { user } = useUser();
  const router = useRouter();
  const [state, setState] = useState<"checking" | "none" | "error">("checking");

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    async function  route() {
      try {
        const token = await getToken();
        const headers = { Authorization: `Bearer ${token}` };

        const admin = await fetch(`${API}/api/admin/studios`, { headers });
        if (admin.ok) return router.replace("/admin");

        const res = await fetch(`${API}/api/me`, { headers });
        if (!res.ok) return setState("error");
        const me = await res.json();
        if (me.studios.length > 0) return router.replace("/projects");
        setState("none");
      } catch {
        setState("error");
      }
    }
    route();
  }, [isLoaded, isSignedIn, getToken, router]);

  if (!isLoaded) return <p className="p-6">Loading...</p>;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6">
      <h1>HT</h1>
      {!isSignedIn ? (
        <>
          <p>Sign in with the email your studio added.</p>
          <SignIn routing="hash" forceRedirectUrl="/" />
        </>
      ) : state === "checking" ? (
        <p>Opening your workspace...</p>
      ) : (
        <div className="max-w-sm text-center">
          <p>
            {state === "none"
              ? `${user?.primaryEmailAddress?.emailAddress} has not been added to a studio yet. Ask your studio owner to add this email.`
              : "We could not reach HT. Please try again shortly."}
          </p>
          <button onClick={() => signOut({ redirectUrl: "/" })}>Use another email</button>
        </div>
      )}
    </main>
  );
}