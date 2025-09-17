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

import { supabase } from "../supabase/supabaseClient";

export default function App() {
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
      const { data: signUpData, error: signUpError } =
        await supabase.auth.signUp({
          email,
          password,
        });
  
      if (signUpError) throw signUpError;
      const user = signUpData.user;
      if (!user) throw new Error("User signup failed");
  
      const fileName = `${user.id}_plate.jpg`;
      const filePath = `plates/${fileName}`;
  
      const response = await fetch(plateImage);
      const blob = await response.blob();
  
      const { error: uploadError } = await supabase.storage
        .from("plates")
        .upload(filePath, blob, { upsert: true });
  
      if (uploadError) throw uploadError;
  
      const {
        data: { publicUrl },
      } = supabase.storage.from("plates").getPublicUrl(filePath);
  
      const { error: insertError } = await supabase.from("drivers").insert([
        {
          auth_id: user.id,
          first_name: firstName,
          last_name: lastName,
          email,
          plate_no: plateNumber,
          plate_image_url: publicUrl,
        },
      ]);
  
      if (insertError) throw insertError;
  
      Alert.alert("Success", "Account successfully created!");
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
            <View style={styles.textContainer}>
              <Text style={styles.title}>Jeepney Driver</Text>
              <Text style={styles.subtitle}>Please Sign up to continue.</Text>
            </View>

            <Image
              source={require("@/assets/images/BayadBoxLogo.png")}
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
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              style={styles.eyeButton}
            >
              <Image
                source={
                  showPassword
                    ? require("@/assets/images/eye-open.png")
                    : require("@/assets/images/eye-closed.png")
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
              placeholderTextColor="#888"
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
                    ? require("@/assets/images/eye-open.png")
                    : require("@/assets/images/eye-closed.png")
                }
                style={styles.eyeIcon}
              />
            </TouchableOpacity>            
          </View>

          {/* Plate Number Input */}
          <TextInput
            style={styles.input}
            placeholder="Plate Number"
            placeholderTextColor="#888"
            value={plateNumber}
            onChangeText={setPlateNumber}
          />

          {/* Upload Plate Number Image */}
          <TouchableOpacity style={styles.uploadButton} onPress={pickPlateImage}>
            <Text style={styles.uploadText}>
              {plateImage ? "Change Plate Image" : "Upload Plate Image"}
            </Text>
          </TouchableOpacity>

          {plateImage && (
            <Image source={{ uri: plateImage }} style={styles.idPreview} />
          )}

          <View style={styles.dividerContainer}>
            <View style={styles.divider} />
          </View>

          <TouchableOpacity style={styles.signInButton} onPress={handleSignUp}>
            <Text style={styles.signInText}>Sign Up</Text>
          </TouchableOpacity>

          <View style={styles.signupContainer}>
            <Text style={styles.signupText}>Already have an account? </Text>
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
  safeArea: {
    flex: 1,
    backgroundColor: "#F2F4F8",
  },
  container: {
    padding: 20,
    alignItems: "center",
  },
  headerContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    width: "100%",
    marginBottom: 20,
    marginTop: 10,
  },
  textContainer: {
    flexShrink: 1,
  },
  logo: {
    width: 80,
    height: 80,
    marginLeft: 10,
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
  },
  subtitle: {
    fontSize: 14,
    color: "#666",
    marginTop: 4,
  },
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
  uploadButton: {
    backgroundColor: "#5C2928",
    paddingVertical: 15,
    borderRadius: 8,
    width: "100%",
    alignItems: "center",
    marginBottom: 10,
  },
  uploadText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  idPreview: {
    width: "100%",
    height: 220,
    borderRadius: 8,
    marginBottom: 15,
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
  passwordInput: {
    flex: 1,
    height: 50,
    paddingHorizontal: 15,
  },
  eyeButton: {
    paddingHorizontal: 10,
  },
  eyeIcon: {
    width: 20,
    height: 10,
    tintColor: "#888",
  },
  signInButton: {
    backgroundColor: "#5C2928",
    paddingVertical: 15,
    width: "100%",
    borderRadius: 8,
    alignItems: "center",
    marginTop: 10,
  },
  signInText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  signupContainer: {
    flexDirection: "row",
    marginTop: 15,
    marginBottom: 30,
  },
  signupText: {
    color: "#666",
  },
  signupLink: {
    color: "#5C2928",
    fontWeight: "bold",
  },
  dividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 10,
    width: "100%",
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: "#ccc",
  },
});
