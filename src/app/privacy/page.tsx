import type { Metadata } from "next";
import { env } from "@/lib/env";
import { Foot } from "@/ui/Landing";

export const metadata: Metadata = { title: "Privacy" };

export default function Privacy() {
  return <><nav className="top"><a href="/" className="wordmark">Cairn</a></nav><main className="page prose">
    <h1>Privacy</h1>
    <p>Last changed 26 December 2026. Cairn for Hevy is run by one person. {env.contact && <>Write to <a href={`mailto:${env.contact}`}>{env.contact}</a> about anything on this page.</>}</p>
    <h2>What we get from Hevy, and what we keep</h2>
    <p>When you connect, Hevy shows you the two permissions Cairn asks for: read workouts, and read your profile. We read your workouts to find out which weights you have lifted.</p>
    <table><thead><tr><th scope="col">We keep</th><th scope="col">Why</th></tr></thead><tbody>
      <tr><th scope="row">Your Hevy user id and username</th><td>To know it is you when you come back</td></tr>
      <tr><th scope="row">Whether you use kilos or pounds</th><td>To name weights your way</td></tr>
      <tr><th scope="row">For each workout: its id, its date, and the heaviest finished set of each lift that has books</th><td>To open the right books and letters, and close them again if you change your log</td></tr>
      <tr><th scope="row">The keys Hevy gives us, encrypted</th><td>To look for new workouts</td></tr></tbody></table>
    <p>We read but do not keep workout titles, notes, photos, other exercises, or other sets. Hevy also offers a link to your profile picture when you sign in; we ignore it. We never ask for body measurements, email or payment details.</p>
    <h2>What you write</h2>
    <p>Notes in books are public to people whose own log shows they have lifted that weight. They see your words and the name you chose, and can tell from it that you have been there too. This happens only when you sign. If you pick up a letter, the person who left it sees that it was picked up, and that you opened it only if you tell them.</p>
    <p>A program checks each note first. It holds back what it cannot judge until a person has read it.</p>
    <p>Letters are encrypted before they are stored. Nobody can read one in Cairn until the person it is for has lifted the weight, and that includes the person who wrote it. The key is kept apart from the database. As the people who run the server we hold that key, so this is strong protection, not a promise that it is technically impossible for us. We do not read letters. If you report one that you have opened, a copy goes to us with your report and is destroyed when we close it.</p>
    <p>The sender of a letter sees that it was picked up. They learn that you opened it only if you press the button that tells them.</p>
    <h2>What we never do</h2>
    <p>No advertising, no selling, no tracking or analytics, no statistics across users, no training of AI. No AI service receives your data.</p>
    <h2>Who else handles it</h2>
    <p>Our hosting company (Vercel) and our database company (Neon) store and carry the data for us, and may do so outside your country. They may not use it for anything else.</p>
    <h2>How long</h2>
    <p>Disconnect under You and everything from Hevy is deleted at once, with your settings and sign-ins. You choose whether your signed notes and unopened letters stay; what stays is no longer tied to you. If you disconnect in Hevy instead, we notice the next time we look, at most about a day later, and delete your training data then. What you wrote waits 30 days in case you come back; after that your notes and account are deleted, and unopened letters stay for the people they are for. Database backups are gone after at most 30 days.</p>
    <h2>Your rights</h2>
    <p>We use your data because you asked us to, by connecting. You can stop at any time, ask for a copy, ask us to correct or delete something, or complain to your data protection authority.</p>
    <h2>Cookies</h2>
    <p>One keeps you signed in for 60 days. One lasts a few minutes while you sign in. There are no others. Drafts, the name you sign with and the links to letters you left are kept in your own browser.</p>
  </main><Foot contact={env.contact} /></>;
}
