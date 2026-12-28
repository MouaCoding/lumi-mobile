import { Input } from "@/components/ui/Input";

const CODE_LENGTH = 6;

interface CodeInputProps {
  value: string;
  onChange: (code: string) => void;
  /** Called with the code once all its digits are there. */
  onComplete: (code: string) => void;
  autoFocus?: boolean;
}

/** For the 6 digits an authenticator app shows. Takes a pasted "123 456" too. */
export function CodeInput({ value, onChange, onComplete, autoFocus }: CodeInputProps) {
  return (
    <Input
      label="6-digit code"
      value={value}
      onChangeText={(text) => {
        const code = text.replace(/\D/g, "").slice(0, CODE_LENGTH);
        onChange(code);
        if (code.length === CODE_LENGTH && code !== value) onComplete(code);
      }}
      autoFocus={autoFocus}
      keyboardType="number-pad"
      autoComplete="one-time-code"
      textContentType="oneTimeCode"
      placeholder="123456"
      className="flex-1 text-foreground dark:text-dark-foreground text-lg tabular-nums web:outline-none"
    />
  );
}
