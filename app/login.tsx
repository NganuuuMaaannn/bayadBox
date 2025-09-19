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

  const postLoginSetup = async (userId: string) => {
  try {
    // Check commuter profile
    const rawCommuter = await AsyncStorage.getItem("pending_profile");
    const rawDriver = await AsyncStorage.getItem("pending_driver_profile");

    if (rawCommuter) {
      const profile = JSON.parse(rawCommuter);

      let downloadURL: string | null = null;

      if (profile.idType && profile.idType !== "Regular" && profile.idImage) {
        const base64 = await readAsStringAsync(profile.idImage, { encoding: "base64" });
        const arrayBuffer = decode(base64);

        const safeType = profile.idType.replace(/\s+/g, "_");
        const fileName = `${userId}/${safeType}.jpg`;

        const { error: storageError } = await supabase.storage
          .from("ids")
          .upload(fileName, arrayBuffer, {
            contentType: "image/jpeg",
            upsert: true,
          });
        if (storageError) throw storageError;

        const { data: publicUrlData } = supabase.storage.from("ids").getPublicUrl(fileName);
        downloadURL = publicUrlData?.publicUrl ?? null;
      }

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
      await AsyncStorage.removeItem("pending_profile");
      console.log("✅ Commuter profile setup completed");
    }

    if (rawDriver) {
      const profile = JSON.parse(rawDriver);

      let plateUrl: string | null = null;

      if (profile.plateImage) {
        const base64 = await readAsStringAsync(profile.plateImage, { encoding: "base64" });
        const arrayBuffer = decode(base64);

        const fileName = `${userId}/plate.jpg`;
        const { error: storageError } = await supabase.storage
          .from("plates")
          .upload(fileName, arrayBuffer, {
            contentType: "image/jpeg",
            upsert: true,
          });
        if (storageError) throw storageError;

        const { data: publicUrlData } = supabase.storage.from("plates").getPublicUrl(fileName);
        plateUrl = publicUrlData?.publicUrl ?? null;
      }

      const { error: insertError } = await supabase.from("drivers").insert([
        {
          driver_id: userId,
          first_name: profile.firstName ?? null,
          last_name: profile.lastName ?? null,
          email: profile.email ?? null,
          plate_no: profile.plateNumber ?? null,
          plate_image_url: plateUrl,
          created_at: new Date().toISOString(),
        },
      ]);

      if (insertError) throw insertError;
      await AsyncStorage.removeItem("pending_driver_profile");
      console.log("✅ Driver profile setup completed");
    }
  } catch (err: unknown) {
    console.error("postLoginSetup error:", err);
    if(err instanceof Error){
      Alert.alert("Profile setup failed", err.message);
    } else {
      Alert.alert("Profile setup faild", "Something went wrong.")
    }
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

      // After successful login
      if (userId) {
        await postLoginSetup(userId);

        // Check if commuter
        const { data: commuterRow } = await supabase
          .from("commuters")
          .select("commuter_id")
          .eq("commuter_id", userId)
          .single();

        if (commuterRow) {
          router.replace("/(usertabs)/home" as Href);
          return;
        }

        // Check if driver
        const { data: driverRow } = await supabase
          .from("drivers")
          .select("driver_id")
          .eq("driver_id", userId)
          .single();

        if (driverRow) {
          router.replace("/(drivertabs)/driverhome" as Href);
          return;
        }

        throw new Error("No profile found for this user");
      }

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
