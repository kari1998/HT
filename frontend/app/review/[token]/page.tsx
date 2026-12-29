import { Suspense } from "react";
import ReviewForm from "./review-form ";

export default function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
    return (
        <main style={{ maxWidth: 600, margin: "0 auto", padding: 24 }}>
            <Suspense fallback={<p>Loading...</p>}>
                <Review params={params} />
            </Suspense>
        </main>
    );

async function Review({ params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    return <ReviewForm token={token} />;
}
}