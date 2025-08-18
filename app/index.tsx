// app/index.tsx
import React from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import LoginForm from "@/app/components/LoginForm";

export default function Index() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F2F4F8" }}>
      <LoginForm />
    </SafeAreaView>
  );
}
