import { create } from "zustand";

/** What a message means. Decides Lumi's face and the colours around it. */
export type LumiTone = "success" | "info" | "warning" | "danger";

export interface DialogButton {
  text: string;
  style?: "cancel" | "destructive";
  onPress?: () => void;
}

interface Toast {
  id: number;
  tone: LumiTone;
  title: string;
  message?: string;
}

interface Dialog extends Toast {
  buttons: DialogButton[];
}

interface DialogState {
  dialog: Dialog | null;
  toast: Toast | null;
}

/** Drawn by components/LumiDialogHost.tsx, mounted once in app/_layout.tsx. */
export const useDialogStore = create<DialogState>(() => ({ dialog: null, toast: null }));

let nextId = 1;

/**
 * Shows a message with Lumi, the same way on phones and on the web. (React
 * Native's `Alert.alert` does nothing on the web.)
 *
 * With `buttons` it's a dialog that waits for a choice. Without them it's a
 * message at the top of the screen: good news closes by itself, warnings and
 * failures stay until the user closes them.
 */
export function showAlert(
  tone: LumiTone,
  title: string,
  message?: string,
  buttons?: DialogButton[],
): void {
  const content = { id: nextId++, tone, title, message };
  if (buttons?.length) useDialogStore.setState({ dialog: { ...content, buttons } });
  else useDialogStore.setState({ toast: content });
}

/** Closes the dialog. Without a choice (Escape, back button) it counts as cancel. */
export function closeDialog(choice?: DialogButton): void {
  const { dialog } = useDialogStore.getState();
  if (!dialog) return;
  // Close first: the choice may open a dialog of its own.
  useDialogStore.setState({ dialog: null });
  (choice ?? dialog.buttons.find((b) => b.style === "cancel"))?.onPress?.();
}

export function dismissToast(id: number): void {
  if (useDialogStore.getState().toast?.id === id) useDialogStore.setState({ toast: null });
}
