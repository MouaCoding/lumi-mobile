import { useEffect } from "react";
import { Linking } from "react-native";
import { openResetLink } from "@/lib/auth/passwordReset";

/** Opens the link from a password reset email, whether or not the app was running. */
export function useResetLink() {
  useEffect(() => {
    Linking.getInitialURL().then((url) => {
      if (url) openResetLink(url);
    });
    const subscription = Linking.addEventListener("url", ({ url }) => openResetLink(url));
    return () => subscription.remove();
  }, []);
}
