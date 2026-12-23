import { notFound } from "next/navigation";
import { Suspense } from "react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";;

type Item = {
    id: number;
    title: string;
    category: string;
    media_url: string;
    description: string | null;
};

type Data = {
    studio: { name: string; slug: string; whatsapp_number: string | null };
    items: Item[];
};

export default function PublicPortfolio({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    return (
        <main style={{ maxWidth: 900, margin: "0 auto", padding: 24 }}>
            <Suspense fallback={<p>Loading...</p>}>
                <Portfolio params={params} />
            </Suspense>
        </main>
    );
}

async function Portfolio({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const res = await fetch(
        `${API}/api/public/studios/${encodeURIComponent(slug)}/portfolio`
    );
    if (res.status === 404) notFound();
    if (!res.ok) {
        return <p>Could not load this portfolio. Please try again later.</p>;
    }
    const data: Data = await res.json();

    return (
        <div>
            <h1>{data.studio.name}</h1>
            <p>Selected work</p>
            {data.studio.whatsapp_number?.startsWith("+") && (
                <p>
                    <a
                        href={`https://wa.me/${data.studio.whatsapp_number.slice(1)}?text=${encodeURIComponent(
                            `Hello ${data.studio.name}, I saw your work and would like to make an inquiry.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        Chat with us on WhatsApp
                    </a>
                </p>
            )}
            {data.items.length === 0 && <p>No work to show yet.</p>}
            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
                    gap: 16,
                }}
            >
                {data.items.map((item) => (
                    <div
                        key={item.id}
                        style={{
                            border: "1px solid rgba(128, 128, 128, 0.5)",
                            borderRadius: 8,
                            padding: 16,
                        }}
                    >
                        <small>{item.category}</small>
                        <h3>{item.title}</h3>
                        {item.description && <p>{item.description}</p>}
                        {/^https?:\/\//i.test(item.media_url) && (
                            <a href={item.media_url} target="_blank" rel="noopener noreferrer">
                                View work
                            </a>
                        )}
                </div>
                ))}
            </div>
        </div>
    );
}