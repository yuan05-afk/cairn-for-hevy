import type { Metadata, Viewport } from "next";
import "@fontsource-variable/mona-sans/wdth.css";
import "@fontsource/la-belle-aurore/400.css";
import "@fontsource/homemade-apple/400.css";
import "@fontsource/square-peg/400.css";
import "./globals.css";
import { Glide } from "@/ui/Glide";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "http://localhost:4200"),
  title: { default: "Cairn for Hevy", template: "%s | Cairn for Hevy" },
  description: "Weights are places. Leave something at one. Only someone who lifts it can pick it up.",
};
export const viewport: Viewport = { themeColor: "#a5bcd2", width: "device-width", initialScale: 1 };

// Every page answers to one person, so none is ever built ahead or shared.
export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}<Glide /></body></html>;
}
