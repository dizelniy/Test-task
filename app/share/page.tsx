import type { Metadata } from "next";
import { SharedSummary } from "@/components/SharedSummary";

export const metadata: Metadata = {
  title: "Итоги встречи",
  description: "О чём договорились и кто за что отвечает.",
  robots: { index: false },
};

export default function SharePage() {
  return <SharedSummary />;
}
