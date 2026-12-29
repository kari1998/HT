"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";

type Review = {
  token: string | null;
  status: string | null;
  note: string | null;
  used: number;
  limit: number;
};

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export default function ReviewLink({ studioId, projectId }: { studioId: number; projectId: number }) {
  const { getToken } = useAuth();
  const [review, setReview] = useState<Review | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const call = useCallback(
    async (method: string, path = "") => {
      try {
        const token = await getToken();
        const res = await fetch(
          `${API}/api/studios/${studioId}/projects/${projectId}/review${path}`,
          { method, headers: { Authorization: `Bearer ${token}` } }
        );
        if (!res.ok) throw new Error(`Review link failed (${res.status})`);
        setReview(await res.json());
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong");
      }
    },
    [getToken, studioId, projectId]
  );

  useEffect(() => {
    call("GET");
  }, [call]);

  return (
    <div style={{ marginTop: 12 }}>
      <h3>Client review</h3>
      {error && <p style={{ color: "red" }}>{error}</p>}
      {review && !review.token && <button
          onClick={() => call("POST")}
          style={{ border: "1px solid #888", borderRadius: 4, padding: "4px 10px" }}
        >
          Create review link
        </button>}
      {review?.token && (
        <div style={{ border: "2px solid #888", borderRadius: 6, padding: 8 }}>
          <p>Send this link to your client:</p>
          <a
            href={`/review/${review.token}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ textDecoration: "underline", wordBreak: "break-all" }}
          >
            {`${window.location.origin}/review/${review.token}`}
          </a>
          <div>
            <button
              onClick={async () => {
                await navigator.clipboard.writeText(
                  `${window.location.origin}/review/${review.token}`
                );
                setCopied(true);
              }}
              style={{ border: "1px solid #888", borderRadius: 4, padding: "4px 10px", marginTop: 8 }}
            >
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
        </div>
      )}
      {review?.status === "approved" && <p>Client approved.</p>}
      {review?.status === "changes" && <p>Client wants changes.</p>}
      {review?.note && <p>Client’s note: {review.note}</p>}
      {review && (
        <p>
          Revision rounds used: {review.used} of {review.limit}
          {review.used > review.limit && " (over the package limit)"}
        </p>
      )}
      {review?.status === "changes" && (
        <button
          onClick={() => call("POST", "/reopen")}
          style={{ border: "1px solid #888", borderRadius: 4, padding: "4px 10px" }}
        >
          New version ready, reopen review
        </button>
      )}
    </div>
  );
}