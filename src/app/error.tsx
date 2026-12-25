"use client";
import { Sky, TopOut } from "@/ui/Scene";
export default function Problem({ reset }: { reset: () => void }) {
  return <main className="arrive"><Sky /><TopOut><span /></TopOut><div className="arrive-words"><img className="lone-stones" src="/art/stones.webp" width={700} height={560} alt="" /><h1>Something slipped.</h1><p>That was us, not you. Nothing you left here is lost.</p><button type="button" className="button" onClick={reset}>Try again</button></div></main>;
}
