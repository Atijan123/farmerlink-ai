import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "FarmerLink AI", description: "Voice-first crop health guidance for smallholder farmers." };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }