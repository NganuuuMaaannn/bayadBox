import React, { useEffect } from "react";
import { Stack } from "expo-router";
import * as Linking from "expo-linking";
import { Alert } from "react-native";

export default function RootLayout() {

  useEffect(() => {
    const subscription = Linking.addEventListener("url", (event) => {
      const url = event.url;
      if (url.includes("topup-success")) {
        Alert.alert("✅ Payment Success", "Your balance will be updated shortly.");
      } else if (url.includes("topup-cancel")) {
        Alert.alert("❌ Payment Cancelled", "You cancelled the top-up.");
      }
    });

    return () => subscription.remove();
  }, []);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        gestureEnabled: true,
      }}
    >
    </Stack>
  );
}
