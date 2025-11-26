// screens/DriverSignup.tsx
import { Picker } from "@react-native-picker/picker";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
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
import AnimatedErrorModal from "../components/AnimatedErrorModal";
import AnimatedSuccessModal from "../components/AnimatedSuccessModal";
import { supabase } from "../supabase/supabaseClient";
import postLoginSetup from "./utils/postLoginSetup";

type IdType = "PUV Category" | "jeepney" | "taxi";

export default function DriverSignup() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorModal, setErrorModal] = useState<{ visible: boolean; message: string }>({ visible: false, message: "" });
  const [successModal, setSuccessModal] = useState<{ visible: boolean; message: string }>({ visible: false, message: "" });
  const [idType, setIdType] = useState<IdType | "">("");
  const [capacity, setCapacity] = useState("");

  const router = useRouter();

  const [licenseNumber, setLicenseNumber] = useState("");
  const [licenseImage, setLicenseImage] = useState<string | null>(null);

  const pickLicenseImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setErrorModal({ visible: true, message: "Media library access required." });
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,// ✅ FIXED
      quality: 0.8,
    });

    if (!result.canceled) {
      setLicenseImage(result.assets[0].uri);
    }
  };

  const chooseLicenseImageOption = () => {
    Alert.alert(
      "Upload License",
      "Choose an option",
      [
        { text: "Take Photo", onPress: captureLicenseImage },
        { text: "Choose From Gallery", onPress: pickLicenseImage },
        { text: "Cancel", style: "cancel" }
      ]
    );
  };

  const captureLicenseImage = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setErrorModal({ visible: true, message: "Camera access required." });
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images, // ✅ NEW FORMAT
      quality: 0.8,
    });

    if (!result.canceled) {
      setLicenseImage(result.assets[0].uri);
    }
  };

  // Flexible PH plate regex (ABC 123, ABC 1234, ABC 12D, 123 ABC)
  const plateRegex = /^([A-Z]{3}\s\d{3,4}|[A-Z]{3}\s\d{2}[A-Z]|[0-9]{3}\s[A-Z]{3})$/;


  const handleSignUp = async () => {

    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      setErrorModal({ visible: true, message: "All fields are required." });
      return;
    }

    if (!licenseNumber.trim()) {
      setErrorModal({ visible: true, message: "License Number is required." });
      return;
    }

    if (!capacity.trim()) {
      setErrorModal({ visible: true, message: "Capacity is required." });
      return;
    }

    if (!idType.trim()) {
      setErrorModal({ visible: true, message: "Please select a PUV category." });
      return;
    }

    if (password.length < 8) {
      setErrorModal({
        visible: true,
        message: "Password must be at least 8 characters long."
      });
      return;
    }

    if (password !== confirmPassword) {
      setErrorModal({
        visible: true,
        message: "Passwords do not match."
      });
      return;
    }

    if (!plateRegex.test(plateNumber.toUpperCase())) {
      setErrorModal({
        visible: true,
        message: "Invalid Plate Number, accepted formats: ABC 123, ABC 1234, ABC 12D, or 123 ABC."
      });
      return;
    }

    if (!licenseImage) {
      setErrorModal({
        visible: true,
        message: "Please upload an image of your LTO license."
      });
      return;
    }

    try {
      // 1. Create auth user
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
      });
      if (signUpError) throw signUpError;
      if (!signUpData.user) throw new Error("Signup failed. Try again.");

      // 2. Sign in immediately
      const { data: loginData, error: loginError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (loginError) throw loginError;

      // 3. Save tokens
      if (loginData.session) {
        const { access_token, refresh_token } = loginData.session;
        await SecureStore.setItemAsync("access_token", access_token);
        await SecureStore.setItemAsync("refresh_token", refresh_token);
      }

      // 4. Insert driver profile
      if (loginData.user) {
        const profile = {
          firstName,
          lastName,
          email,
          plate_no: plateNumber,
          license_no: licenseNumber,
          license_image_url: licenseImage,
          capacity_max: Number(capacity),
          puv_type: idType
        };
        await postLoginSetup(loginData.user.id, {
          firstName,
          lastName,
          email,
          plateNumber: plateNumber,
          licenseNumber: licenseNumber,
          plateImage: licenseImage,
          capacity_max: Number(capacity),
          puv_type: idType,
        });
      }

      setSuccessModal({
        visible: true,
        message: "Sign up successful! Driver account created, wait for the admin to verify."
      });

    } catch (error) {
      console.error("Driver signup error:", error);

      setErrorModal({
        visible: true,
        message: error instanceof Error ? error.message : String(error)
      });
    }
  };


  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <AnimatedErrorModal
          visible={errorModal.visible}
          message={errorModal.message}
          onClose={() => setErrorModal({ visible: false, message: "" })}
        />
        <AnimatedSuccessModal
          visible={successModal.visible}
          message={successModal.message}
          onClose={() => {
            setSuccessModal({ visible: false, message: "" });
            router.replace("/drivers/DriverVerification");
          }}
        />
        <KeyboardAwareScrollView
          contentContainerStyle={[styles.container, { flexGrow: 1 }]}
          enableOnAndroid
          extraScrollHeight={30}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerContainer}>
            <View style={styles.textContainer}>
              <Text style={styles.title}>Driver</Text>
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
            autoCapitalize="none"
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

          <View style={styles.line} />

          <TextInput
            style={styles.input}
            placeholder="Plate Number"
            autoCapitalize="characters"
            value={plateNumber}
            onChangeText={setPlateNumber}
          />

          <View style={styles.pickerContainer}>
            <Picker
              selectedValue={idType}
              onValueChange={(itemValue) => setIdType(itemValue as IdType)}
            >
              <Picker.Item label="PUV Category" value="" enabled={false} />
              <Picker.Item label="Jeepney" value="jeepney" />
              <Picker.Item label="Taxi" value="taxi" />
            </Picker>
          </View>

          <TextInput
            style={styles.input}
            placeholder="Capacity"
            keyboardType="number-pad"
            value={capacity}
            onChangeText={(text) => {
              const numeric = text.replace(/[^0-9]/g, "");

              if (Number(numeric) > 24) {
                Alert.alert("Note", "Maximum of 24");
                return;
              }

              setCapacity(numeric);

              if (numeric.length === 1) {
                Alert.alert("Note", "Capacity must be precise");
              }
            }}
          />

          <TextInput
            style={styles.input}
            placeholder="License Number"
            autoCapitalize="characters"
            value={licenseNumber}
            onChangeText={setLicenseNumber}
          />

          <TouchableOpacity style={styles.uploadButton} onPress={chooseLicenseImageOption}>
            <Text style={styles.uploadText}>
              {licenseImage ? "Change License Image" : "Upload License Image"}
            </Text>
          </TouchableOpacity>


          {licenseImage && <Image source={{ uri: licenseImage }} style={styles.idPreview} />}


          <TouchableOpacity style={styles.signUpButton} onPress={handleSignUp}>
            <Text style={styles.signUpText}>Sign Up</Text>
          </TouchableOpacity>

          <View style={styles.termsContainer}>
            <Text style={styles.termsText}>
              By signing up, you agree to our{" "}
              <Text style={styles.termsLink} onPress={() => router.push("../both/termscondition")}>
                Terms & Conditions
              </Text>{" "}
              and{" "}
              <Text style={styles.termsText}>
                Privacy Policy
              </Text>.
            </Text>
          </View>

        </KeyboardAwareScrollView>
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
  uploadButton: {
    backgroundColor: "#5C2928",
    paddingVertical: 15,
    width: "100%",
    borderRadius: 8,
    alignItems: "center",
    marginTop: 10,
  },
  uploadText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  idPreview: {
    width: "100%",
    height: 220,
    borderRadius: 8,
    marginTop: 10,
    marginBottom: 10,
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
    textDecorationLine: "underline"
  },
  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 20
  },
  signupText: { color: "#666" },
  signupLink: { color: "#5C2928", fontWeight: "bold" },
  eyeIcon: {
    width: 20,
    height: 10,
    tintColor: "#888",
  },
  pickerContainer: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    backgroundColor: "#fff",
    marginBottom: 15,
  },
  line: {
    width: "100%",
    height: 1,
    backgroundColor: "#ccc",
    marginVertical: 20,
  },
});
