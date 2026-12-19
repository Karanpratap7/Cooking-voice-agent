import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cooking Voice Agent",
  description: "Hands-free recipe guidance",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}