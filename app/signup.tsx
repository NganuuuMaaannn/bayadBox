// screens/SignUp.tsx
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import AnimatedErrorModal from "../components/AnimatedErrorModal";
import AnimatedSuccessModal from "../components/AnimatedSuccessModal";
import { supabase } from "../supabase/supabaseClient";

export default function SignUpScreen() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [registrationCode, setRegistrationCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const [errorModal, setErrorModal] = useState<{ visible: boolean; message: string }>({
    visible: false,
    message: "",
  });
  const [successModal, setSuccessModal] = useState<{ visible: boolean; message: string }>({
    visible: false,
    message: "",
  });

  const router = useRouter();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const handleSignUp = async () => {
    try {
      if (loading) return;

      if (!firstName.trim() || !lastName.trim() || !email.trim() || !registrationCode.trim()) {
        setErrorModal({ visible: true, message: "All fields are required." });
        return;
      }
      if (!emailRegex.test(email)) {
        setErrorModal({ visible: true, message: "Please enter a valid email address." });
        return;
      }
      if (password.length < 8) {
        setErrorModal({
          visible: true,
          message: "Password must be at least 8 characters long.",
        });
        return;
      }
      if (password !== confirmPassword) {
        setErrorModal({ visible: true, message: "Passwords do not match." });
        return;
      }

      setLoading(true);

      // 🔍 1. Check RFID registration code
      const { data: card, error: cardError } = await supabase
        .from("rfid_cards")
        .select("*")
        .eq("registration_code", registrationCode)
        .eq("is_registered", false)
        .single();

      if (cardError || !card) {
        setErrorModal({
          visible: true,
          message: "Invalid or already used registration code.",
        });
        setLoading(false)
        return;
      }

      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
      });
      if (signUpError) throw signUpError;
      if (!signUpData.user || !signUpData.session) {
        throw new Error("Signup failed. Try again.");
      }

      const userId = signUpData.user.id;

      const { access_token, refresh_token } = signUpData.session;
      await SecureStore.setItemAsync("access_token", access_token);
      await SecureStore.setItemAsync("refresh_token", refresh_token);

      const { error: insertError } = await supabase.from("commuters").insert([
        {
          commuter_id: userId,
          first_name: firstName,
          last_name: lastName,
          email,
        },
      ]);
      if (insertError) throw insertError;

      // 🔗 5. Link RFID to this commuter
      const { error: updateError } = await supabase
        .from("rfid_cards")
        .update({
          is_registered: true,
          commuter_id: userId,
          activated_at: new Date(),
        })
        .eq("registration_code", registrationCode);
      if (updateError) throw updateError;

      // ✅ 6. Success
      setSuccessModal({
        visible: true,
        message: "Account created and RFID activated successfully!",
      });
    } catch (err) {
      console.error("signup error:", err);
      setErrorModal({
        visible: true,
        message: err instanceof Error ? err.message : "Something went wrong.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        {/* Error Modal */}
        <AnimatedErrorModal
          visible={errorModal.visible}
          message={errorModal.message}
          onClose={() => setErrorModal({ visible: false, message: "" })}
        />

        {/* Success Modal */}
        <AnimatedSuccessModal
          visible={successModal.visible}
          message={successModal.message}
          onClose={() => {
            setSuccessModal({ visible: false, message: "" });
            router.replace("/(usertabs)/home");
          }}
        />

        <KeyboardAwareScrollView
          contentContainerStyle={[styles.container, { flexGrow: 1 }]}
          enableOnAndroid
          extraScrollHeight={30}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.headerContainer}>
            <View style={styles.textContainer}>
              <Text style={styles.title}>Commuter</Text>
              <Text style={styles.subtitle}>Please sign up to continue.</Text>
            </View>
            <Image
              source={require("@/assets/images/BayadBoxLogo2.png")}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>

          {/* Inputs */}
          <TextInput
            style={styles.input}
            placeholder="First name"
            value={firstName}
            onChangeText={setFirstName}
          />
          <TextInput
            style={styles.input}
            placeholder="Last name"
            value={lastName}
            onChangeText={setLastName}
          />
          <TextInput
            style={styles.input}
            placeholder="Email"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
          />
          <TextInput
            style={styles.input}
            placeholder="Registration Code"
            value={registrationCode}
            onChangeText={setRegistrationCode}
          />

          {/* Password */}
          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Password (min 8 chars)"
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              style={styles.eyeButton}
            >
              <Image
                source={
                  showPassword
                    ? require("@/assets/images/eye-closed.png")
                    : require("@/assets/images/eye-open.png")
                }
                style={styles.eyeIcon}
              />
            </TouchableOpacity>
          </View>

          {/* Confirm Password */}
          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Confirm Password"
              secureTextEntry={!showPassword}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              style={styles.eyeButton}
            >
              <Image
                source={
                  showPassword
                    ? require("@/assets/images/eye-closed.png")
                    : require("@/assets/images/eye-open.png")
                }
                style={styles.eyeIcon}
              />
            </TouchableOpacity>
          </View>

          {/* Sign Up Button */}
          <TouchableOpacity
            style={styles.signInButton}
            onPress={handleSignUp}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.signInText}>Sign Up</Text>
            )}
          </TouchableOpacity>

          {/* Terms */}
          <View style={styles.termsContainer}>
            <Text style={styles.termsText}>
              By signing up, you agree to our{" "}
              <Text style={styles.termsLink} onPress={() => router.push("../both/termscondition")}>
                Terms & Conditions
              </Text>{" "}
              and{" "}
              <Text style={styles.termsText}>Privacy Policy</Text>.
            </Text>
          </View>
        </KeyboardAwareScrollView>

        {/* Already have account */}
        <View style={styles.signupContainer}>
          <Text style={styles.signupText}>Already have an account? </Text>
          <TouchableOpacity onPress={() => router.push("/login")}>
            <Text style={styles.signupLink}>Login</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

/* ✨ Styles */
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F2F4F8" },
  container: { padding: 20, alignItems: "center" },
  headerContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    width: "100%",
    marginBottom: 20,
    marginTop: 10,
  },
  textContainer: { flexShrink: 1 },
  logo: { width: 80, height: 80, marginLeft: 10 },
  title: { fontSize: 26, fontWeight: "bold" },
  subtitle: { fontSize: 14, color: "#666", marginTop: 4 },
  input: {
    width: "100%",
    height: 50,
    backgroundColor: "#fff",
    borderRadius: 8,
    paddingHorizontal: 15,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#ccc",
  },
  passwordContainer: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ccc",
    marginBottom: 15,
  },
  passwordInput: { flex: 1, height: 50, paddingHorizontal: 15 },
  eyeButton: { paddingHorizontal: 10 },
  signInButton: {
    backgroundColor: "#5C2928",
    paddingVertical: 15,
    width: "100%",
    borderRadius: 8,
    alignItems: "center",
    marginTop: 10,
  },
  signInText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  termsContainer: {
    marginTop: 15,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  termsText: {
    textAlign: "center",
    color: "#666",
    lineHeight: 18,
  },
  termsLink: {
    color: "#5C2928",
    fontWeight: "bold",
    textDecorationLine: "underline",
  },
  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 20,
  },
  signupText: { color: "#666" },
  signupLink: { color: "#5C2928", fontWeight: "bold" },
  eyeIcon: { width: 20, height: 10, tintColor: "#888" },
});
