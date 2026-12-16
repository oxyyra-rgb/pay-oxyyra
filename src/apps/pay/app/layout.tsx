import type { Metadata } from "next";
import "./globals.css";
import "../../../packages/shared/ui/subscription-plan-card.css";
import "./checkout/checkout-style.css";

const payUrl =
  process.env.NEXT_PUBLIC_OXYYRA_PAY_URL ?? "https://pay.oxyyra.com";

export const metadata: Metadata = {
  metadataBase: new URL(payUrl),
  title: {
    default: "Oxyyra Pay",
    template: "%s · Oxyyra Pay",
  },
  description:
    "Secure subscription checkout and billing for Oxyyra products.",
  icons: {
    icon: "/oxyyra-mark.svg",
    shortcut: "/oxyyra-mark.svg",
    apple: "/oxyyra-mark.svg",
  },
  openGraph: {
    title: "Oxyyra Pay",
    description: "One checkout. Every Oxyyra tool.",
    url: payUrl,
    siteName: "Oxyyra Pay",
    images: [{ url: "/og.png", width: 1536, height: 864 }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Oxyyra Pay",
    description: "One checkout. Every Oxyyra tool.",
    images: ["/og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
