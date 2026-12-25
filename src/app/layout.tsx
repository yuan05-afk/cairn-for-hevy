import type { Metadata, Viewport } from "next";
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/caveat/500.css";
import "@fontsource/kalam/400.css";
import "@fontsource/mansalva/400.css";
import "./globals.css";
import { Paint } from "@/ui/Plate";

export const metadata: Metadata = {
  title: { default: "Cairn for Hevy", template: "%s | Cairn for Hevy" },
  description: "Weights are places. Leave something at one. Only someone who lifts it can pick it up.",
};
export const viewport: Viewport = { themeColor: "#b9cbd4", width: "device-width", initialScale: 1 };

// Every page answers to one person, so none is ever built ahead or shared.
export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><Paint />{children}</body></html>;
}
