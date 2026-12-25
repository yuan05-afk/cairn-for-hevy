import Link from "next/link";
export const Top = ({ here }: { here?: "letters" | "you" }) => (
  <nav className="top" aria-label="Cairn">
    <Link href="/" className="wordmark">Cairn</Link>
    <Link href="/letters" aria-current={here === "letters" ? "page" : undefined}>Letters</Link>
    <Link href="/you" aria-current={here === "you" ? "page" : undefined}>You</Link>
  </nav>
);
