import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  Alert,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Picker } from "@react-native-picker/picker";

export default function App() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [idType, setIdType] = useState("None");
  const [idImage, setIdImage] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();

  const pickImage = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (permissionResult.granted === false) {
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
      setIdImage(result.assets[0].uri);
    }
  };


  const handleSignUp = () => {
    if (password.length < 8) {
      Alert.alert("Error", "Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert("Error", "Passwords do not match.");
      return;
    }
    if (!idImage) {
      Alert.alert("Error", "Please upload an image of your ID.");
      return;
    }

    console.log("First:", firstName);
    console.log("Last:", lastName);
    console.log("Email:", email);
    console.log("ID Type:", idType);
    console.log("Password:", password);
    console.log("ID Image:", idImage);

    Alert.alert("Success", "Account created successfully!");
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAwareScrollView
          contentContainerStyle={styles.container}
          enableOnAndroid={true}
          extraScrollHeight={30}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerContainer}>
            <View style={styles.textContainer}>
              <Text style={styles.title}>Sign Up</Text>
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

          {/* Dropdown for ID Type */}
          <View style={styles.pickerContainer}>
            <Picker
              selectedValue={idType}
              onValueChange={(itemValue) => setIdType(itemValue)}
            >
              <Picker.Item label="None" value="None" />
              <Picker.Item label="Student ID" value="Student ID" />
              <Picker.Item label="Senior/PWD ID" value="Senior/PWD ID" />
            </Picker>
          </View>

          {/* Upload ID Image */}
          { idType !== "None" && (
            <>
              <TouchableOpacity style={styles.uploadButton} onPress={pickImage}>
                <Text style={styles.uploadText}>
                  {idImage ? "Change ID Image" : "Upload ID Image"}
                </Text>
              </TouchableOpacity>

              {idImage && (
                <Image source={{ uri: idImage }} style={styles.idPreview} />
              )}
            </>
          )}

          <View style={styles.dividerContainer}>
            <View style={styles.divider} />
          </View>

          <TouchableOpacity style={styles.signInButton} onPress={handleSignUp}>
            <Text style={styles.signInText}>Sign Up</Text>
          </TouchableOpacity>

          <View style={styles.signupContainer}>
            <Text style={styles.signupText}>Already have account? </Text>
            <TouchableOpacity onPress={() => router.push("/")}>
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
    alignItems: "center",
    padding: 20,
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



  pickerContainer: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    backgroundColor: "#fff",
    marginBottom: 15,
  },



  uploadButton: {
    backgroundColor: "#6E1E1E",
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
    backgroundColor: "#6E1E1E",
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
    color: "#6E1E1E",
    fontWeight: "bold",
  },



  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 10,
    width: '100%',
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: '#ccc',
  },
});
