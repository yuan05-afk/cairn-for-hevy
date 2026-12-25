import type { Metadata } from "next";
import { env } from "@/lib/env";
import { Foot } from "@/ui/Landing";

export const metadata: Metadata = { title: "Terms" };

export default function Terms() {
  return <><nav className="top"><a href="/" className="wordmark">Cairn</a></nav><main className="page prose">
    <h1>Terms</h1>
    <p>Last changed 26 December 2026.</p>
    <h2>What this is</h2><p>Cairn is a free, independent companion for Hevy. Hevy does not make, run or endorse it. You need a Hevy account and must be 16 or older.</p>
    <h2>Lift what is right for you</h2><p>Nothing here is training advice. No letter is worth an injury, and none of them goes away. If a letter pushes you to lift something you should not, leave it, and report it if you want to.</p>
    <h2>What you leave here</h2><p>Your words stay yours. By signing a book you let Cairn show your note to people who have been to that weight. Be kind. No hate, threats, sexual content, advertising, or other people's private details, and nothing that pushes people towards getting hurt. We may remove notes and block people who do this.</p>
    <h2>If something breaks</h2><p>We take care of what you leave, but this is a small free project and comes without a guarantee. Keep your own copy of anything you could not bear to lose. If Cairn ever closes, we will say so on the front page at least 30 days before.</p>
  </main><Foot contact={env.contact} /></>;
}
