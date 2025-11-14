import { useRouter, type Href } from "expo-router";
import React, { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../supabase/supabaseClient";
import AsyncStorage from "@react-native-async-storage/async-storage";

import CustomInput from "@/components/CustomInput";
import PasswordInput from "@/components/PasswordInput";
import CustomButton from "@/components/CustomButton";
import ErrorModal from "@/components/ErrorModal";
import * as SecureStore from "expo-secure-store";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorModalVisible, setErrorModalVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSignIn = async () => {
    try {
      if (loading) return;
      setLoading(true);

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      const userId = data.user?.id;
      const userEmail = data.user?.email;

      if (data.session) {
        const { access_token, refresh_token } = data.session;
        await SecureStore.setItemAsync("access_token", access_token);
        await SecureStore.setItemAsync("refresh_token", refresh_token);
      }

      if (userId && userEmail) {
        const { data: commuterRow, error: commuterError } = await supabase
          .from("commuters")
          .select("commuter_id")
          .eq("email", userEmail)
          .maybeSingle();

        if (commuterError) throw commuterError;

        if (!commuterRow) {
          throw new Error("Commuter record not found.");
        }

        const { data: rfidCard, error: rfidError } = await supabase
          .from("rfid_cards")
          .select("rfid_tag, is_registered")
          .eq("commuter_id", commuterRow.commuter_id)
          .eq("is_registered", true)
          .maybeSingle();

        if (rfidError) throw rfidError;

        // 3. Store session info locally
        await AsyncStorage.setItem(
          "userSession",
          JSON.stringify({
            email: userEmail,
            type: "commuter",
            rfid_tag: rfidCard?.rfid_tag ?? null,
          })
        );

        if (!rfidCard) {
          //Add New Screen or sumthn
        } else {
          router.replace("/(usertabs)/home" as Href);
        }

        // --- Check Driver Account ---
        const { data: driverRow, error: driverError } = await supabase
          .from("drivers")
          .select("driver_id, is_verified")
          .eq("email", userEmail)
          .maybeSingle();

        if (driverError) throw driverError;

        if (driverRow) {
          await AsyncStorage.setItem(
            "userSession",
            JSON.stringify({ email: userEmail, type: "driver" })
          );

          if (driverRow.is_verified === false) {
            router.replace("/drivers/DriverVerification" as Href);
          } else {
            router.replace("/(drivertabs)/driverhome" as Href);
          }
          return;
        }
      }
    } catch (err) {
      console.log("signin error:", err);
      if (err instanceof Error) {
        if (err.message.includes("Invalid login credentials")) {
          setErrorMessage("Incorrect email or password. Please try again.");
        } else {
          setErrorMessage(err.message);
        }
      } else {
        setErrorMessage("Please check your credentials.");
      }
      setErrorModalVisible(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAwareScrollView
          contentContainerStyle={styles.container}
          enableOnAndroid={true}
          extraScrollHeight={20}
        >
          <Image
            source={require("@/assets/images/BayadBoxLogo2.png")}
            style={styles.logo}
            resizeMode="contain"
          />

          <Text style={styles.title}>Login</Text>
          <Text style={styles.subtitle}>Please sign in to continue.</Text>

          <CustomInput placeholder="Email" value={email} onChangeText={setEmail} />
          <PasswordInput value={password} onChangeText={setPassword} />

          <CustomButton
            title={loading ? "Logging in..." : "Login"}
            onPress={handleSignIn}
          />

        </KeyboardAwareScrollView>

        <View style={styles.signupContainer}>
          <Text style={styles.signupText}>Don’t have an account? </Text>
          <Text
            style={styles.signupLink}
            onPress={() => router.push("/signupoption")}
          >
            Sign Up
          </Text>
        </View>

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
  safeArea: { flex: 1, backgroundColor: "#F2F4F8" },
  container: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
  logo: { width: 200, height: 200 },
  title: { fontSize: 26, fontWeight: "bold", marginTop: 30, alignSelf: "flex-start" },
  subtitle: { fontSize: 14, color: "#666", marginBottom: 20, alignSelf: "flex-start" },
  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 20,
  },
  signupText: { color: "#666" },
  signupLink: { color: "#5C2928", fontWeight: "bold" },
});
