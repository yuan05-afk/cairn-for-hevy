import type { Metadata, Viewport } from "next";
import "@fontsource-variable/geologica/index.css";
import "@fontsource/caveat/500.css";
import "@fontsource/kalam/400.css";
import "@fontsource/mansalva/400.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "http://localhost:4200"),
  title: { default: "Cairn for Hevy", template: "%s | Cairn for Hevy" },
  description: "Weights are places. Leave something at one. Only someone who lifts it can pick it up.",
};
export const viewport: Viewport = { themeColor: "#a5bcd2", width: "device-width", initialScale: 1 };

// Every page answers to one person, so none is ever built ahead or shared.
export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
