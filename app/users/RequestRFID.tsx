import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  TouchableOpacity,
  ImageBackground,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

export default function RequestRFIDCard() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [address, setAddress] = useState("");

  const handleRequest = () => {
    if (!fullName.trim() || !address.trim()) {
      Alert.alert("Incomplete Details", "Please fill in all required fields.");
      return;
    }
    Alert.alert("Request Sent ✅", `RFID Request submitted for ${fullName}`);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerText}>Request RFID Card</Text>
        <Ionicons style={styles.titleIcon} name="card" />
      </View>

      {/* Inputs and Preview */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={styles.instruction}>
            Fill in your details to generate a sample RFID Card preview.
          </Text>

          {/* Full Name */}
          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your full name"
            value={fullName}
            onChangeText={setFullName}
          />

          {/* Address */}
          <Text style={styles.label}>Address</Text>
          <TextInput
            style={[styles.input, { height: 80 }]}
            placeholder="Enter your address"
            multiline
            value={address}
            onChangeText={setAddress}
          />

          {/* Live Card Preview */}
          <Text style={styles.previewTitle}>Card Preview</Text>
          <ImageBackground
            source={require("@/assets/images/RFIDcard.png")} // ✅ put RFIDcard.png inside /assets folder
            style={styles.cardPreview}
            imageStyle={{ borderRadius: 12 }}
          >
            <View style={styles.overlayTextContainer}>
              <Text style={styles.cardName}>
                {fullName || "Your Full Name Here"}
              </Text>
              <Text style={styles.cardAddress}>
                {address || "Your Address Here"}
              </Text>
            </View>
          </ImageBackground>

          {/* Submit Button */}
          <TouchableOpacity style={styles.requestButton} onPress={handleRequest}>
            <Text style={styles.requestButtonText}>Request RFID Card</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: "#F2F4F8" },
    header: {
        backgroundColor: "#5C2928",
        padding: 20,
        borderRadius: 10,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        margin: 16,
    },
    backButton: { marginRight: 10 },
    headerText: {
        color: "#fff",
        fontSize: 18,
        fontWeight: "bold",
        flex: 1,
        textAlign: "center",
    },
    titleIcon: { color: "white", fontSize: 28 },
    container: {
        padding: 20,
    },
    instruction: {
        textAlign: "center",
        fontSize: 15,
        color: "#333",
        marginBottom: 25,
    },
    label: {
        fontSize: 14,
        fontWeight: "bold",
        color: "#333",
        marginBottom: 6,
    },
    input: {
        width: "100%",
        backgroundColor: "#fff",
        borderRadius: 8,
        paddingHorizontal: 15,
        paddingVertical: 12,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: "#ccc",
    },
    previewTitle: {
        fontSize: 15,
        fontWeight: "bold",
        marginTop: 15,
        marginBottom: 8,
        color: "#5C2928",
    },
    cardPreview: {
        width: "100%",
        height: 210,
        borderRadius: 12,
        overflow: "hidden",
        justifyContent: "flex-end",
        padding: 1,
        marginBottom: 30,
    },
    overlayTextContainer: {
        position: "absolute",
        bottom: 20,
        left: 25,
    },
    cardName: {
        color: "#fff",
        fontSize: 18,
        fontWeight: "bold",
    },
    cardAddress: {
        color: "#fff",
        fontSize: 8,
        marginTop: 2,
        width: "85%",
    },
    requestButton: {
        backgroundColor: "#5C2928",
        paddingVertical: 16,
        borderRadius: 8,
        alignItems: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    requestButtonText: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "600",
    },
});
