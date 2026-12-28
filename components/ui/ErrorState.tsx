import { EmptyState } from "./EmptyState";

interface ErrorStateProps {
  title: string;
  message: string;
  actionLabel?: string;
  onRetry?: () => void;
}

/** A page or section that couldn't be shown. */
export function ErrorState({ title, message, actionLabel = "Try again", onRetry }: ErrorStateProps) {
  return (
    <EmptyState lumi="danger" title={title} subtitle={message} actionLabel={actionLabel} onAction={onRetry} />
  );
}
