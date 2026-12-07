import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/lora";
import "@fontsource-variable/lora/wght-italic.css";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import { MusicProvider } from "./music";
import "./globals.css";

export const metadata: Metadata = {
  title: "Slow Dating — Đảo tâm sự",
  description:
    "Thả câu, mở một lá thư ẩn danh và lắng nghe câu chuyện của một người xa lạ.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="vi">
      {/* Browser extensions can add attributes to the static body before React hydrates. */}
      <body suppressHydrationWarning>
        <MusicProvider>{children}</MusicProvider>
      </body>
    </html>
  );
}
