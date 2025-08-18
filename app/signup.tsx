import React from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import SignUpForm from "@/app/components/SignUpForm";

export default function SignUpScreen() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F2F4F8" }}>
      <SignUpForm />
    </SafeAreaView>
  );
}
