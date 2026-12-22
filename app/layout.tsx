import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Шрифт лежит в проекте одним файлом. Google Fonts отдаёт кириллицу и пробелы в разных файлах,
// из-за этого длинный текст без абзацев рвётся на тысячи кусочков, и поле ввода тормозит.
const wix = localFont({ src: "./fonts/wix-madefor.woff2", variable: "--font-wix", weight: "400 800" });

export const metadata: Metadata = {
  title: "Сухой остаток: резюме и задачи из расшифровки встречи",
  description:
    "Вставьте расшифровку встречи и получите краткое резюме и список задач с ответственными и сроками.",
};

export const viewport: Viewport = {
  themeColor: "#f4ece2",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={wix.variable}>
      <body>{children}</body>
    </html>
  );
}
