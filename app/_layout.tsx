import * as Linking from "expo-linking";
import { Stack, useRouter } from "expo-router";
import React, { useEffect } from "react";

export default function RootLayout() {
  const router = useRouter();

  useEffect(() => {
    const handleDeepLink = (event: { url: string }) => {
      const url = event.url;

      if (url.includes("topup-success")) {
        router.replace("/success");
      } else if (url.includes("topup-cancel")) {
        router.replace("/cancel");
      }
    };

    // Listen while the app is open
    const subscription = Linking.addEventListener("url", handleDeepLink);

    // Handle when app is launched via deep link
    Linking.getInitialURL().then((url) => {
      if (url) handleDeepLink({ url });
    });

    return () => subscription.remove();
  }, [router]);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        gestureEnabled: true,
      }}
    />
  );
}
