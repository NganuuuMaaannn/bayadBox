// screens/SetPin.tsx
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { useRouter, type Href } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { supabase } from "../supabase/supabaseClient";
import { Ionicons } from "@expo/vector-icons";

export default function SetPinScreen() {
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [storedPin, setStoredPin] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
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
          return;
        }

        const { data: driver } = await supabase
          .from("drivers")
          .select("pin")
          .eq("driver_id", userId)
          .maybeSingle();

        if (driver?.pin) {
          setStoredPin(driver.pin);
        }
      } catch (err) {
        console.log("fetchPin error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchPin();
  }, []);

  const savePin = async () => {
    if (newPin.length !== 4 || !/^\d+$/.test(newPin)) {
      Alert.alert("Error", "PIN must be exactly 4 numeric digits.");
      return;
    }

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) throw new Error("No active user session");
      const userId = user.id;

      if (storedPin && currentPin !== storedPin) {
        Alert.alert("Error", "Current PIN is incorrect.");
        return;
      }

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
        Alert.alert("Success", storedPin ? "PIN updated successfully!" : "PIN set successfully!");
        router.replace("/(usertabs)/home" as Href);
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
        Alert.alert("Success", storedPin ? "PIN updated successfully!" : "PIN set successfully!");
        router.replace("/(drivertabs)/driverhome" as Href);
        return;
      }

      throw new Error("No commuter or driver profile found.");
    } catch (err) {
      console.log("savePin error:", err);
      Alert.alert("Error", err instanceof Error ? err.message : "Failed to save PIN");
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#5C2928" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Back Button */}
      { storedPin && (
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color="#5C2928" />
        </TouchableOpacity>
      )}

      <Text style={styles.title}>
        {storedPin ? "Update Your PIN" : "Set Your 4-digit PIN"}
      </Text>

      {storedPin && (
        <TextInput
          style={styles.input}
          placeholder="Enter Current PIN"
          keyboardType="number-pad"
          secureTextEntry
          maxLength={4}
          value={currentPin}
          onChangeText={setCurrentPin}
        />
      )}

      <TextInput
        style={styles.input}
        placeholder="Enter New PIN"
        keyboardType="number-pad"
        secureTextEntry
        maxLength={4}
        value={newPin}
        onChangeText={setNewPin}
      />

      <TouchableOpacity style={styles.button} onPress={savePin}>
        <Text style={styles.buttonText}>{storedPin ? "Update PIN" : "Save PIN"}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
  backButton: {
    position: "absolute",
    top: 40,
    left: 20,
    padding: 8,
  },
  title: { fontSize: 22, fontWeight: "bold", marginBottom: 20 },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    width: "60%",
    padding: 12,
    textAlign: "center",
    fontSize: 20,
    marginBottom: 20,
  },
  button: { backgroundColor: "#5C2928", padding: 15, borderRadius: 8 },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
});
