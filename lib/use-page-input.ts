import { useEffect, useRef, useState } from "react";

type Handlers = {
  onFile: (file: File) => void;
  onText: (text: string) => void;
};

/**
 * Файл можно бросить в любое место страницы, а текст вставить, даже если поле не выбрано.
 * Возвращает, держат ли файл над страницей прямо сейчас.
 */
export function usePageInput(handlers: Handlers) {
  const latest = useRef(handlers);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    latest.current = handlers;
  });

  useEffect(() => {
    const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes("Files");

    function over(event: DragEvent) {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setIsDragging(true);
    }

    function leave(event: DragEvent) {
      if (!event.relatedTarget) setIsDragging(false);
    }

    function drop(event: DragEvent) {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setIsDragging(false);
      latest.current.onFile(event.dataTransfer!.files[0]);
    }

    function paste(event: ClipboardEvent) {
      const text = event.clipboardData?.getData("text/plain");
      const file = event.clipboardData?.files[0];
      const isTyping = (event.target as Element).closest("input, textarea");

      // Из Word вместе с текстом копируется картинка, поэтому сначала смотрим на текст.
      if (!text && file) latest.current.onFile(file);
      else if (text && !isTyping) latest.current.onText(text);
      else return;
      event.preventDefault();
    }

    document.addEventListener("dragover", over);
    document.addEventListener("dragleave", leave);
    document.addEventListener("drop", drop);
    document.addEventListener("paste", paste);
    return () => {
      document.removeEventListener("dragover", over);
      document.removeEventListener("dragleave", leave);
      document.removeEventListener("drop", drop);
      document.removeEventListener("paste", paste);
    };
  }, []);

  return isDragging;
}
