import React from "react";
import { View, Text, Pressable } from "react-native";
import * as Sentry from "@sentry/react-native";

interface Props {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  errorMessage?: string;
}

/**
 * React error boundary that catches unhandled render errors and displays
 * a user-friendly fallback instead of crashing the entire app.
 *
 * Must be a class component — React does not support error boundaries
 * in functional components (as of React 18).
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // Log the error with component stack for debugging
    console.error("[ErrorBoundary] Caught render error:", error.message);
    console.error("[ErrorBoundary] Component stack:", info.componentStack);

    Sentry.captureException(error, {
      extra: { componentStack: info.componentStack },
    });
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: undefined });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      return (
        <View className="flex-1 items-center justify-center p-8 bg-background dark:bg-dark-background">
          <Text className="text-xl font-semibold text-foreground dark:text-dark-foreground mb-2 text-center">
            Something went wrong
          </Text>
          <Text className="text-muted-foreground dark:text-dark-muted-foreground text-center text-sm leading-relaxed mb-6 max-w-xs">
            Lumi encountered an unexpected error. Tap below to try again.
          </Text>
          <Pressable
            className="bg-primary px-6 py-3 rounded-xl active:opacity-80"
            onPress={this.handleReset}
          >
            <Text className="text-white font-medium">Try again</Text>
          </Pressable>
        </View>
      );
    }

    return this.props.children;
  }
}

/** Lighter fallback for screen-level boundaries — shows inline error with back action. */
export function ScreenErrorFallback({
  onRetry,
  message = "This screen encountered an error.",
}: {
  onRetry?: () => void;
  message?: string;
}) {
  return (
    <View className="flex-1 items-center justify-center p-8 bg-background dark:bg-dark-background">
      <Text className="text-foreground dark:text-dark-foreground font-semibold mb-2">
        Oops
      </Text>
      <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm text-center mb-4">
        {message}
      </Text>
      {onRetry && (
        <Pressable
          className="bg-card dark:bg-dark-card border border-border dark:border-dark-border px-5 py-2 rounded-xl active:opacity-70"
          onPress={onRetry}
        >
          <Text className="text-foreground dark:text-dark-foreground text-sm font-medium">Retry</Text>
        </Pressable>
      )}
    </View>
  );
}
