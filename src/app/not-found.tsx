import { Sky, TopOut } from "@/ui/Scene";
export default function NotFound() {
  return <main className="arrive"><Sky /><TopOut><span /></TopOut><div className="arrive-words"><img className="lone-stones" src="/art/stones.webp" width={700} height={560} alt="" /><h1>There is no place here.</h1><p>The address may have a letter missing.</p><a className="button" href="/">Go to the mountain</a></div></main>;
}
