import { useState } from "react";
import { Pressable, Text } from "react-native";
import { Input, type InputProps } from "./Input";

/** Password field with a show/hide control. */
export function PasswordInput(props: Omit<InputProps, "secureTextEntry" | "rightElement">) {
  const [visible, setVisible] = useState(false);
  return (
    <Input
      {...props}
      autoCapitalize="none"
      autoCorrect={false}
      secureTextEntry={!visible}
      rightElement={
        <Pressable
          onPress={() => setVisible((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={visible ? "Hide password" : "Show password"}
          hitSlop={12}
        >
          <Text className="text-accent text-sm font-medium">{visible ? "Hide" : "Show"}</Text>
        </Pressable>
      }
    />
  );
}
