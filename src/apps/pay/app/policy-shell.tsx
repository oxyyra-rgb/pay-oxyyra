import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function PolicyShell({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <main className="policy-page">
      <header>
        <Link className="pay-brand" href="/">
          <img src="/oxyyra-mark.svg" alt="" />
          <span><strong>Oxyyra</strong><small>Pay</small></span>
        </Link>
        <Link href="/"><ArrowLeft size={13} /> Back to Oxyyra Pay</Link>
      </header>
      <article>
        <span>{eyebrow}</span>
        <h1>{title}</h1>
        <p className="policy-intro">{intro}</p>
        <small>Last updated: 4 August 2026</small>
        <div className="policy-content">{children}</div>
      </article>
    </main>
  );
}
