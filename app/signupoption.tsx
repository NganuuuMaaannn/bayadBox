import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, Text, View, Image, TouchableOpacity } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import CustomButton from "@/components/CustomButton";

export default function LoginScreen() {
  const router = useRouter();

  const handleSignUp = () => {
    router.replace("/signup");
  };

  const handleDriverSignUp = () => {
    router.replace("/driversignup");
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.container}>
          {/* Logo */}
          <Image
            source={require("@/assets/images/BayadBoxLogo2.png")}
            style={styles.logo}
            resizeMode="contain"
          />

          {/* Title */}
          <Text style={styles.subtitle}>Choose your role to continue</Text>

          {/* Buttons */}
          <View style={styles.buttonGroup}>
            <CustomButton title="Commuter" onPress={handleSignUp} />
            <CustomButton title="Jeepney Driver" onPress={handleDriverSignUp} />

            {/* Already have account */}
            <View style={styles.signupContainer}>
              <Text style={styles.signupText}>Already have an account? </Text>
              <TouchableOpacity onPress={() => router.push("/login")}>
                <Text style={styles.signupLink}>Login</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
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
    paddingHorizontal: 20,
  },
  logo: {
    width: 120,
    height: 120,
    marginBottom: 30,
  },
  subtitle: {
    color: "#666",
    marginBottom: 10,
    textAlign: "center",
  },
  buttonGroup: {
    width: "100%",
    alignItems: "center",
  },
  signupContainer: {
    flexDirection: "row",
    marginTop: 20,
  },
  signupText: {
    color: "#666",
  },
  signupLink: {
    color: "#5C2928",
    fontWeight: "bold",
  },
});
