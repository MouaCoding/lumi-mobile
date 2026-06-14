import { ActivityIndicator, View } from "react-native";

export function PageLoadingSpinner() {
  return (
    <View className="py-6 items-center">
      <ActivityIndicator size="small" color="#174145" />
    </View>
  );
}
