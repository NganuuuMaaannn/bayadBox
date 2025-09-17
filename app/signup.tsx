// screens/SignUp.tsx (overwrite your existing file)
import { Picker } from "@react-native-picker/picker";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../supabase/supabaseClient";

type IdType = "Regular" | "Student ID" | "Senior/PWD ID";

export default function SignUpScreen() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [idType, setIdType] = useState<IdType>("Regular");
  const [idImage, setIdImage] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const pickImage = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      Alert.alert("Permission Required", "You need to allow access to photos.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled && result.assets?.length) {
      const uri = result.assets[0].uri;
      setIdImage(uri);
      console.log("picked uri:", uri);
    }
  };

  // Save pending profile to AsyncStorage for post-login processing
  const savePendingProfile = async (profile: Record<string, any>) => {
    try {
      await AsyncStorage.setItem("pending_profile", JSON.stringify(profile));
    } catch (e) {
      console.warn("Failed saving pending profile:", e);
    }
  };

  const handleSignUp = async () => {
    try {
      if (loading) return;
      // client-side validation
      if (password.length < 8) {
        Alert.alert("Error", "Password must be at least 8 characters long.");
        return;
      }
      if (password !== confirmPassword) {
        Alert.alert("Error", "Passwords do not match.");
        return;
      }
      if (idType !== "Regular" && !idImage) {
        Alert.alert("Error", "Please upload an image of your ID.");
        return;
      }

      setLoading(true);

      // sign up only (do not insert into commuters yet)
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
      });

      if (signUpError) throw signUpError;

      // Save the collected profile locally so Login screen can finish setup after auth
      await savePendingProfile({
        firstName,
        lastName,
        email,
        idType,
        idImage, // local URI
      });

      // Inform user and send them to login to confirm / sign in
      if (!signUpData.user) {
        // often means email confirmation required
        Alert.alert(
          "Account created",
          "Please check your email and confirm your account. After confirmation, log in to complete profile setup."
        );
      } else {
        Alert.alert("Account created", "You can now log in to complete profile setup.");
      }

      router.push("/login");
    } catch (err: unknown) {
      console.log("signup error:", err);
      if (err instanceof Error) {
        Alert.alert("Sign up error", err.message);
      } else {
        Alert.alert("Sign up error", "Something went wrong");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAwareScrollView
          contentContainerStyle={[styles.container, { flexGrow: 1 }]}
          enableOnAndroid
          extraScrollHeight={30}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerContainer}>
            <View style={styles.textContainer}>
              <Text style={styles.title}>Commuter</Text>
              <Text style={styles.subtitle}>Please Sign up to continue.</Text>
            </View>
            <Image
              source={require("@/assets/images/BayadBoxLogo2.png")}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>

          <TextInput
            style={styles.input}
            placeholder="First name"
            placeholderTextColor="#888"
            value={firstName}
            onChangeText={setFirstName}
          />
          <TextInput
            style={styles.input}
            placeholder="Last name"
            placeholderTextColor="#888"
            value={lastName}
            onChangeText={setLastName}
          />
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#888"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
          />

          {/* Password */}
          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Password (min 8 chars)"
              placeholderTextColor="#888"
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeButton}>
              <Image source={showPassword ? require("@/assets/images/eye-open.png") : require("@/assets/images/eye-closed.png")} style={styles.eyeIcon} />
            </TouchableOpacity>
          </View>

          {/* Confirm Password */}
          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Confirm Password"
              placeholderTextColor="#888"
              secureTextEntry={!showPassword}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeButton}>
              <Image source={showPassword ? require("@/assets/images/eye-open.png") : require("@/assets/images/eye-closed.png")} style={styles.eyeIcon} />
            </TouchableOpacity>
          </View>

          {/* ID Type Picker */}
          <View style={styles.pickerContainer}>
            <Picker selectedValue={idType} onValueChange={(itemValue) => setIdType(itemValue)}>
              <Picker.Item label="Regular" value="Regular" />
              <Picker.Item label="Student ID" value="Student ID" />
              <Picker.Item label="Senior/PWD ID" value="Senior/PWD ID" />
            </Picker>
          </View>

          {/* Upload ID if needed */}
          {(idType === "Student ID" || idType === "Senior/PWD ID") && (
            <>
              <TouchableOpacity style={styles.uploadButton} onPress={pickImage}>
                <Text style={styles.uploadText}>{idImage ? "Change ID Image" : "Upload ID Image"}</Text>
              </TouchableOpacity>
              {idImage && <Image source={{ uri: idImage }} style={styles.idPreview} />}
            </>
          )}

          <View style={styles.dividerContainer}>
            <View style={styles.divider} />
          </View>

          <TouchableOpacity style={styles.signInButton} onPress={handleSignUp} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.signInText}>Sign Up</Text>}
          </TouchableOpacity>

          <View style={styles.signupContainer}>
            <Text style={styles.signupText}>Already have account? </Text>
            <TouchableOpacity onPress={() => router.push("/login")}>
              <Text style={styles.signupLink}>Login</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAwareScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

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
  eyeIcon: { width: 20, height: 10, tintColor: "#888" },
  pickerContainer: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    backgroundColor: "#fff",
    marginBottom: 15,
  },
  uploadButton: {
    backgroundColor: "#5C2928",
    paddingVertical: 15,
    borderRadius: 8,
    width: "100%",
    alignItems: "center",
    marginBottom: 10,
  },
  uploadText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  idPreview: { width: "100%", height: 220, borderRadius: 8, marginBottom: 15 },
  signInButton: {
    backgroundColor: "#5C2928",
    paddingVertical: 15,
    width: "100%",
    borderRadius: 8,
    alignItems: "center",
    marginTop: 10,
  },
  signInText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  signupContainer: { flexDirection: "row", marginTop: 15, marginBottom: 30 },
  signupText: { color: "#666" },
  signupLink: { color: "#5C2928", fontWeight: "bold" },
  dividerContainer: { flexDirection: "row", alignItems: "center", marginVertical: 10, width: "100%" },
  divider: { flex: 1, height: 1, backgroundColor: "#ccc" },
});
