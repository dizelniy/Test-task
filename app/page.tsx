import { MeetingApp } from "@/components/MeetingApp";

export default function Home() {
  // Записи расшифровывает отдельный сервис. Без его ключа всё остальное работает как обычно.
  return <MeetingApp canTranscribe={Boolean(process.env.OPENAI_API_KEY)} />;
}
