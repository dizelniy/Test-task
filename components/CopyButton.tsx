import { useState } from "react";
import { Icon } from "./Icon";
import ui from "./ui.module.css";

type Props = {
  text: string;
  className?: string;
};

export function CopyButton({ text, className = ui.quiet }: Props) {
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
    <button type="button" className={className} onClick={copy} aria-live="polite">
      <Icon name={status === "Скопировано" ? "check" : "copy"} /> {status ?? "Скопировать"}
    </button>
  );
}
