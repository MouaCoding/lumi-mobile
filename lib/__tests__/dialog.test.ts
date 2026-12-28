import { closeDialog, dismissToast, showAlert, useDialogStore } from "../dialog";

const state = () => useDialogStore.getState();

beforeEach(() => useDialogStore.setState({ dialog: null, toast: null }));

it("shows a plain message as a toast", () => {
  showAlert("danger", "Couldn't save your bookmark", "Check your connection.");
  expect(state().toast).toMatchObject({
    tone: "danger",
    title: "Couldn't save your bookmark",
    message: "Check your connection.",
  });
  expect(state().dialog).toBeNull();
});

it("shows a message with choices as a dialog", () => {
  showAlert("warning", "Sign out?", undefined, [
    { text: "Cancel", style: "cancel" },
    { text: "Sign out" },
  ]);
  expect(state().dialog?.buttons.map((b) => b.text)).toEqual(["Cancel", "Sign out"]);
  expect(state().toast).toBeNull();
});

it("replaces the toast on screen, so repeated failures don't pile up", () => {
  showAlert("danger", "First");
  const first = state().toast!.id;
  showAlert("danger", "Second");
  expect(state().toast?.title).toBe("Second");
  // The first toast's timer may still fire; it must not close the second.
  dismissToast(first);
  expect(state().toast?.title).toBe("Second");
});

it("closes the dialog before running the choice, so the choice can open another", () => {
  const open: (string | undefined)[] = [];
  showAlert("danger", "Delete your account?", undefined, [
    { text: "Cancel", style: "cancel" },
    {
      text: "Delete",
      onPress: () => {
        open.push(state().dialog?.title);
        showAlert("danger", "Couldn't delete");
      },
    },
  ]);
  closeDialog(state().dialog!.buttons[1]);
  expect(open).toEqual([undefined]);
  expect(state().dialog).toBeNull();
  expect(state().toast?.title).toBe("Couldn't delete");
});

it("treats closing without choosing as cancel", () => {
  const cancel = jest.fn();
  const remove = jest.fn();
  showAlert("warning", "Clear?", undefined, [
    { text: "Clear", style: "destructive", onPress: remove },
    { text: "Cancel", style: "cancel", onPress: cancel },
  ]);
  closeDialog();
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(remove).not.toHaveBeenCalled();
  closeDialog(); // already closed
  expect(cancel).toHaveBeenCalledTimes(1);
});
