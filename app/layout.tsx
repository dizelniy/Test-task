import type { Metadata, Viewport } from "next";
import { Dela_Gothic_One, Onest } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

// Тяжёлый Dela Gothic плавает в названии, Onest говорит от лица приложения,
// а Literata — это речь участников встречи.
const dela = Dela_Gothic_One({ subsets: ["cyrillic"], weight: "400", variable: "--font-display" });
const onest = Onest({ subsets: ["cyrillic", "latin"], variable: "--font-ui" });

// Literata лежит в проекте одним файлом. Google Fonts отдаёт кириллицу и пробелы в разных файлах,
// из-за этого длинный текст без абзацев рвётся на тысячи кусочков, и поле ввода тормозит.
const literata = localFont({ src: "./fonts/literata.woff2", variable: "--font-speech" });

export const metadata: Metadata = {
  title: "Сухой остаток: резюме и задачи из расшифровки встречи",
  description:
    "Вставьте расшифровку встречи и получите краткое резюме и список задач с ответственными и сроками.",
};

export const viewport: Viewport = {
  themeColor: "#e3ece6",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={`${dela.variable} ${onest.variable} ${literata.variable}`}>
      <body>{children}</body>
    </html>
  );
}
