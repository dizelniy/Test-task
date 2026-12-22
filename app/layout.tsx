import type { Metadata, Viewport } from "next";
import { Literata, Onest } from "next/font/google";
import "./globals.css";

// Два голоса страницы: Onest говорит от лица приложения, Literata — это речь участников встречи.
const onest = Onest({ subsets: ["cyrillic", "latin"], variable: "--font-ui" });
const literata = Literata({ subsets: ["cyrillic", "latin"], variable: "--font-speech" });

export const metadata: Metadata = {
  title: "Сухой остаток: резюме и задачи из расшифровки встречи",
  description:
    "Вставьте расшифровку встречи и получите краткое резюме и список задач с ответственными и сроками.",
};

export const viewport: Viewport = {
  themeColor: "#dfe8e2",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={`${onest.variable} ${literata.variable}`}>
      <body>{children}</body>
    </html>
  );
}
