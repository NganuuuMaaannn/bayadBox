// screens/SetPin.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter, type Href } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AnimatedErrorModal from "../components/AnimatedErrorModal";
import AnimatedSuccessModal from "../components/AnimatedSuccessModal";
import { supabase } from "../supabase/supabaseClient";

export default function SetPinScreen() {
  const [step, setStep] = useState<"current" | "new">("new"); // flow control
  const [pinInput, setPinInput] = useState(""); // current input buffer
  const [storedPin, setStoredPin] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorModal, setErrorModal] = useState<{ visible: boolean; message: string }>({ visible: false, message: "" });
  const [successModal, setSuccessModal] = useState<{ visible: boolean; message: string }>({ visible: false, message: "" });
  const router = useRouter();

  useEffect(() => {
    const fetchPin = async () => {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) throw new Error("No active user session");
        const userId = user.id;

        const { data: commuter } = await supabase
          .from("commuters")
          .select("pin")
          .eq("commuter_id", userId)
          .maybeSingle();

        if (commuter?.pin) {
          setStoredPin(commuter.pin);
          setStep("current"); // if pin exists, start by asking current
          return;
        }

        const { data: driver } = await supabase
          .from("drivers")
          .select("pin")
          .eq("driver_id", userId)
          .maybeSingle();

        if (driver?.pin) {
          setStoredPin(driver.pin);
          setStep("current");
        }
      } catch (err) {
        console.log("fetchPin error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchPin();
  }, []);

  const savePin = async (newPin: string) => {
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) throw new Error("No active user session");
      const userId = user.id;

      const { data: commuter } = await supabase
        .from("commuters")
        .select("commuter_id")
        .eq("commuter_id", userId)
        .maybeSingle();

      if (commuter) {
        const { error } = await supabase
          .from("commuters")
          .update({ pin: newPin })
          .eq("commuter_id", userId);
        if (error) throw error;

        await SecureStore.setItemAsync("pin", newPin);
        setSuccessModal({
          visible: true,
          message: storedPin ? "PIN updated successfully!" : "PIN set successfully!"
        });
        return;
      }

      const { data: driver } = await supabase
        .from("drivers")
        .select("driver_id")
        .eq("driver_id", userId)
        .maybeSingle();

      if (driver) {
        const { error } = await supabase
          .from("drivers")
          .update({ pin: newPin })
          .eq("driver_id", userId);
        if (error) throw error;

        await SecureStore.setItemAsync("pin", newPin);
        setSuccessModal({
          visible: true,
          message: storedPin ? "PIN updated successfully!" : "PIN set successfully!"
        });
        return;
      }

      throw new Error("No commuter or driver profile found.");
    } catch (err) {
      console.log("savePin error:", err);
      Alert.alert("Error", err instanceof Error ? err.message : "Failed to save PIN");
    }
  };

  const handleKeyPress = (digit: string) => {
    if (pinInput.length < 4) {
      setPinInput((prev) => prev + digit);
    }
  };

  const handleDelete = () => {
    setPinInput((prev) => prev.slice(0, -1));
  };

  const handleSubmit = () => {
    if (pinInput.length !== 4) {
      Alert.alert("Error", "PIN must be exactly 4 digits.");
      return;
    }

    if (!storedPin) {
      // First-time PIN set
      savePin(pinInput);
      return;
    }

    if (step === "current") {
      if (pinInput !== storedPin) {
        // Alert.alert("Error", "Current PIN is incorrect.");
        setErrorModal({ visible: true, message: "Current PIN is incorrect." });
        setPinInput("");
        return;
      }
      // Move to new PIN step
      setPinInput("");
      setStep("new");
      return;
    }

    if (step === "new") {
      savePin(pinInput);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#5C2928" />
      </View>
    );
  }

  // Dynamic labels
  const titleText = !storedPin
    ? "Enter 4 digit PIN"
    : step === "current"
    ? "Enter current 4 digit PIN"
    : "Enter new 4 digit PIN";

  const buttonText = !storedPin
    ? "Set PIN"
    : step === "current"
    ? "Next"
    : "Update PIN";

  return (
    <SafeAreaView style={styles.safeArea}>
      <AnimatedErrorModal
        visible={errorModal.visible}
        message={errorModal.message}
        onClose={() => setErrorModal({ visible: false, message: "" })}
      />
      <AnimatedSuccessModal
        visible={successModal.visible}
        message={successModal.message}
        onClose={async () => {
          setSuccessModal({ visible: false, message: "" });
          // Check user type and navigate accordingly
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            const { data: commuter } = await supabase
              .from("commuters")
              .select("commuter_id")
              .eq("commuter_id", user.id)
              .maybeSingle();
            if (commuter) {
              router.replace("/(usertabs)/home" as Href);
              return;
            }
            const { data: driver } = await supabase
              .from("drivers")
              .select("driver_id")
              .eq("driver_id", user.id)
              .maybeSingle();
            if (driver) {
              router.replace("/(drivertabs)/driverhome" as Href);
              return;
            }
          }
        }}
      />
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerText}>Set PIN</Text>
        <Ionicons name="key-outline" style={styles.titleIcon} />
      </View>

      <View style={styles.container}>
        {/* Title */}
        <Text style={styles.title}>{titleText}</Text>

        {/* PIN Display */}
        <View style={styles.pinDisplay}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={styles.pinBox}>
              <Text style={styles.pinDot}>{pinInput[i] ? "•" : ""}</Text>
            </View>
          ))}
        </View>

        {/* Keypad */}
        <View style={styles.keypad}>
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
            <TouchableOpacity
              key={digit}
              style={styles.key}
              onPress={() => handleKeyPress(digit)}
            >
              <Text style={styles.keyText}>{digit}</Text>
            </TouchableOpacity>
          ))}
          <View style={styles.key}>
            <Image
              source={require("@/assets/images/BayadBoxLogo2.png")}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
          <TouchableOpacity style={styles.key} onPress={() => handleKeyPress("0")}>
            <Text style={styles.keyText}>0</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.key} onPress={handleDelete}>
            <Ionicons name="backspace" size={24} color="#5C2928" />
          </TouchableOpacity>
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          style={[styles.button, pinInput.length < 4 && { opacity: 0.6 }]}
          onPress={handleSubmit}
          disabled={pinInput.length < 4}
        >
          <Text style={styles.buttonText}>{buttonText}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F2F4F8",
  },
  header: {
    backgroundColor: "#5C2928",
    padding: 20,
    borderRadius: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    margin: 16,
    marginBottom: 20,
  },
  backButton: {
    padding: 4,
  },
  headerText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
    flex: 1,
    textAlign: "center",
  },
  titleIcon: {
    color: "white",
    fontSize: 26,
  },
  logo: { width: 40, height: 40 },
  container: {
    flex: 1,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 20, fontWeight: "600", marginBottom: 20 },
  pinDisplay: {
    flexDirection: "row",
    justifyContent: "center",
    marginBottom: 50,
  },
  pinBox: {
    width: 50,
    height: 50,
    borderWidth: 2,
    borderColor: "#5C2928",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginHorizontal: 8,
    backgroundColor: "#fff",
  },
  pinDot: { fontSize: 35, fontWeight: "bold", color: "#5C2928" },
  keypad: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
  },
  key: {
    width: "30%",
    aspectRatio: 1,
    justifyContent: "center",
    alignItems: "center",
    margin: "1.5%",
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 10,
    backgroundColor: "#fff",
    elevation: 1,
    shadowColor: "#ccc",
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  keyText: { fontSize: 24, fontWeight: "600", color: "#5C2928" },
  button: {
    backgroundColor: "#5C2928",
    paddingVertical: 14,
    paddingHorizontal: 40,
    borderRadius: 8,
    width: "100%",
    alignItems: "center",
    marginTop: 20,
  },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
});
