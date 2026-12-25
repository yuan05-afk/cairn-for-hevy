"use client";
export default function Problem({ reset }: { reset: () => void }) {
  return <main className="page"><h1>Something slipped.</h1><p>That was us, not you. Nothing you left here is lost.</p><p><button type="button" className="button" onClick={reset}>Try again</button></p></main>;
}
