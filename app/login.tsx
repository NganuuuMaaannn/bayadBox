import { useRouter, type Href } from "expo-router";
import React, { useState } from "react";
import {
  Image,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase/firebaseConfig";

import CustomInput from "@/components/CustomInput";
import PasswordInput from "@/components/PasswordInput";
import CustomButton from "@/components/CustomButton";
import ErrorModal from "@/components/ErrorModal";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorModalVisible, setErrorModalVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const router = useRouter();

  const handleSignIn = async () => {
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      console.log("Logged in:", userCredential.user.uid);
      router.replace("/(usertabs)/home" as Href);
    } catch (err: any) {
      if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password") {
        setErrorMessage("Incorrect email or password. Please try again.");
      } else if (err.code === "auth/user-not-found") {
        setErrorMessage("No account found with this email.");
      } else {
        setErrorMessage("Please check your credentials.");
      }
      setErrorModalVisible(true);
    }
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAwareScrollView
          contentContainerStyle={styles.container}
          enableOnAndroid={true}
          extraScrollHeight={20}
          keyboardShouldPersistTaps="handled"
        >
          <Image
            source={require("@/assets/images/BayadBoxLogo2.png")}
            style={styles.logo}
            resizeMode="contain"
          />

          <Text style={styles.title}>Login</Text>
          <Text style={styles.subtitle}>Please Sign in to continue.</Text>

          {/* 🔹 Email Input */}
          <CustomInput
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
          />

          {/* 🔹 Password Input */}
          <PasswordInput
            value={password}
            onChangeText={setPassword}
          />

          {/* 🔹 Sign In Button */}
          <CustomButton title="Login" onPress={handleSignIn} />

          {/* 🔹 Sign Up Link */}
          <View style={styles.signupContainer}>
            <Text style={styles.signupText}>Don’t have an account? </Text>
            <Text
              style={styles.signupLink}
              onPress={() => router.push("/signupoption")}
            >
              Sign Up
            </Text>
          </View>
        </KeyboardAwareScrollView>

        {/* 🔹 Error Modal */}
        <ErrorModal
          visible={errorModalVisible}
          title="Login Failed"
          message={errorMessage}
          onClose={() => setErrorModalVisible(false)}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F2F4F8",
  },
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  logo: {
    width: 200,
    height: 200,
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    marginTop: 30,
    alignSelf: "flex-start",
  },
  subtitle: {
    fontSize: 14,
    color: "#666",
    marginBottom: 20,
    alignSelf: "flex-start",
  },
  signupContainer: {
    flexDirection: "row",
    marginTop: 15,
  },
  signupText: {
    color: "#666",
  },
  signupLink: {
    color: "#5C2928",
    fontWeight: "bold",
  },
});
