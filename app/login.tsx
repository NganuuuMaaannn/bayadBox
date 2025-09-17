// screens/Login.tsx (overwrite your existing file)
import { useRouter, type Href } from "expo-router";
import React, { useState, useEffect } from "react";
import { Image, StyleSheet, Text, View, ActivityIndicator, Alert } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../supabase/supabaseClient";

import CustomInput from "@/components/CustomInput";
import PasswordInput from "@/components/PasswordInput";
import CustomButton from "@/components/CustomButton";
import ErrorModal from "@/components/ErrorModal";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { readAsStringAsync } from "expo-file-system/legacy";
import { decode } from "base64-arraybuffer";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorModalVisible, setErrorModalVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  // Called after successful sign-in to finish profile setup if pending_profile exists
  const postLoginSetup = async (userId: string) => {
    try {
      const raw = await AsyncStorage.getItem("pending_profile");
      if (!raw) return;
      const profile = JSON.parse(raw) as {
        firstName?: string;
        lastName?: string;
        email?: string;
        idType?: string;
        idImage?: string | null; // local uri
      };

      let downloadURL: string | null = null;

      if (profile.idType && profile.idType !== "Regular" && profile.idImage) {
        // convert file -> base64 -> ArrayBuffer
        const base64 = await readAsStringAsync(profile.idImage, { encoding: "base64" });
        const arrayBuffer = decode(base64);

        const safeType = profile.idType.replace(/\s+/g, "_");
        const fileName = `${userId}/${safeType}.jpg`;
        
        const { error: storageError } = await supabase.storage.from("ids").upload(fileName, arrayBuffer, {
          contentType: "image/jpeg",
          upsert: true,
        });
        if (storageError) throw storageError;

        // get public url (if bucket is public)
        const { data: publicUrlData } = supabase.storage.from("ids").getPublicUrl(fileName);
        downloadURL = publicUrlData?.publicUrl ?? null;
      }

      // Insert commuter row
      const { error: insertError } = await supabase.from("commuters").insert([
        {
          commuter_id: userId,
          first_name: profile.firstName ?? null,
          last_name: profile.lastName ?? null,
          email: profile.email ?? null,
          id_type: profile.idType ?? "Regular",
          id_image_url: downloadURL,
          created_at: new Date().toISOString(),
        },
      ]);

      if (insertError) throw insertError;

      // cleanup
      await AsyncStorage.removeItem("pending_profile");
      console.log("Profile setup completed for user", userId);
    } catch (err: any) {
      console.error("postLoginSetup error:", err);
  
      let msg = "Profile setup failed.";
      if (err?.message) {
        msg += `\n\nDetails: ${err.message}`;
      } else {
        msg += `\n\n${JSON.stringify(err, null, 2)}`;
      }
  
      Alert.alert("Profile setup failed", msg);
    }
  };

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
      console.log("Logged in:", userId);

      // Attempt to finish profile setup if there is a pending_profile
      if (userId) {
        await postLoginSetup(userId);
      }

      // Navigate to your app (home)
      router.replace("/(usertabs)/home" as Href);
    } catch (err) {
      console.log("signin error:", err);
      if (err instanceof Error) {
        if (err.message.includes("Invalid login credentials")) {
          setErrorMessage("Incorrect email or password. Please try again.");
        } else if (err.message.includes("User not found")) {
          setErrorMessage("No account found with this email.");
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
        <KeyboardAwareScrollView contentContainerStyle={styles.container} enableOnAndroid={true} extraScrollHeight={20} keyboardShouldPersistTaps="handled">
          <Image source={require("@/assets/images/BayadBoxLogo2.png")} style={styles.logo} resizeMode="contain" />

          <Text style={styles.title}>Login</Text>
          <Text style={styles.subtitle}>Please Sign in to continue.</Text>

          <CustomInput placeholder="Email" value={email} onChangeText={setEmail} />
          <PasswordInput value={password} onChangeText={setPassword} />

          <CustomButton title={loading ? "Logging in..." : "Login"} onPress={handleSignIn}/>

          <View style={styles.signupContainer}>
            <Text style={styles.signupText}>Don’t have an account? </Text>
            <Text style={styles.signupLink} onPress={() => router.push("/signupoption")}>
              Sign Up
            </Text>
          </View>
        </KeyboardAwareScrollView>

        <ErrorModal visible={errorModalVisible} title="Login Failed" message={errorMessage} onClose={() => setErrorModalVisible(false)} />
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
  signupContainer: { flexDirection: "row", marginTop: 15 },
  signupText: { color: "#666" },
  signupLink: { color: "#5C2928", fontWeight: "bold" },
});
