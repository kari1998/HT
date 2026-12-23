import WhoAmI from "./whoami";

export default function Home() {
  return (
    <main style={{ padding: 40 }}>
      <h1>HT</h1>
      <WhoAmI />
      <p>
        <a href="/sign-in">Sign in</a> | <a href="/sign-up">Sign up</a> | <a href="/packages">Packages</a> | <a href="/clients">Clients</a>
        | <a href="/projects">Projects</a>
      </p>
    </main>
  );
}