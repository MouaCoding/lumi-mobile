import { Appear } from "@/components/Motion";
import { LumiAlert } from "./LumiAlert";

interface FormMessageProps {
  message: string | null;
  tone?: "error" | "info";
}

/** Inline form feedback, announced by screen readers when it appears. */
export function FormMessage({ message, tone = "error" }: FormMessageProps) {
  if (!message) return null;
  return (
    <Appear>
      <LumiAlert tone={tone === "error" ? "danger" : "info"} message={message} />
    </Appear>
  );
}
