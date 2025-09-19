import * as ImagePicker from "expo-image-picker";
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
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { supabase } from "../supabase/supabaseClient";

export default function DriverSignup() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [plateImage, setPlateImage] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const router = useRouter();
  const plateRegex = /^[A-Z]{3}\s\d{3,4}$/;

  const pickPlateImage = async () => {
    const permissionResult =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permissionResult.granted) {
      Alert.alert("Permission Required", "You need to allow access to photos.");
      return;
    }

    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });

    if (!result.canceled) {
      setPlateImage(result.assets[0].uri);
    }
  };

  const handleSignUp = async () => {
    if (password.length < 8) {
      Alert.alert("Error", "Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert("Error", "Passwords do not match.");
      return;
    }
    if (!plateNumber.trim()) {
      Alert.alert("Error", "Please enter your plate number.");
      return;
    }
    if (!plateRegex.test(plateNumber.toUpperCase())) {
      Alert.alert(
        "Invalid Plate Number",
        "Plate number must follow format: ABC 123 or ABC 1234."
      );
      return;
    }
    if (!plateImage) {
      Alert.alert("Error", "Please upload an image of your plate number.");
      return;
    }

    try {
      // 1. Create user in auth
      const { data: signUpData, error: signUpError } =
        await supabase.auth.signUp({
          email,
          password,
        });

      if (signUpError) throw signUpError;
      const user = signUpData.user;
      if (!user) throw new Error("User signup failed");

      // 2. Store pending profile in AsyncStorage
      const pendingProfile = {
        firstName,
        lastName,
        email,
        plateNumber,
        plateImage,
      };

      await AsyncStorage.setItem(
        "pending_driver_profile",
        JSON.stringify(pendingProfile)
      );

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
    } catch (error) {
      if (error instanceof Error) {
        Alert.alert("Error", error.message);
      } else {
        Alert.alert("Error", String(error));
      }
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
            <Text style={styles.title}>Driver Sign Up</Text>
          </View>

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
              <Text>{showPassword ? "🙈" : "👁"}</Text>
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
          </View>

          <TextInput
            style={styles.input}
            placeholder="Plate Number"
            value={plateNumber}
            onChangeText={setPlateNumber}
          />

          <TouchableOpacity style={styles.uploadButton} onPress={pickPlateImage}>
            <Text style={styles.uploadText}>
              {plateImage ? "Change Plate Image" : "Upload Plate Image"}
            </Text>
          </TouchableOpacity>

          {plateImage && (
            <Image source={{ uri: plateImage }} style={styles.idPreview} />
          )}

          <TouchableOpacity style={styles.signUpButton} onPress={handleSignUp}>
            <Text style={styles.signUpText}>Sign Up</Text>
          </TouchableOpacity>
        </KeyboardAwareScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F2F4F8" },
  container: { padding: 20, alignItems: "center" },
  headerContainer: { marginBottom: 20 },
  title: { fontSize: 26, fontWeight: "bold" },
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
  uploadButton: {
    backgroundColor: "#5C2928",
    paddingVertical: 15,
    borderRadius: 8,
    width: "100%",
    alignItems: "center",
    marginBottom: 10,
  },
  uploadText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  idPreview: {
    width: "100%",
    height: 220,
    borderRadius: 8,
    marginBottom: 15,
  },
  signUpButton: {
    backgroundColor: "#5C2928",
    paddingVertical: 15,
    width: "100%",
    borderRadius: 8,
    alignItems: "center",
    marginTop: 10,
  },
  signUpText: { color: "#fff", fontSize: 16, fontWeight: "600" },
});
