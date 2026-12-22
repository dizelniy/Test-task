import { useState } from "react";
import ui from "./ui.module.css";

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [status, setStatus] = useState<string | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Скопировано");
    } catch {
      setStatus("Не удалось скопировать");
    }
    setTimeout(() => setStatus(null), 2000);
  }

  return (
    <button type="button" className={ui.link} onClick={copy} aria-live="polite">
      {status ?? label}
    </button>
  );
}
