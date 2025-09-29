import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Alert,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as SecureStore from "expo-secure-store";
import { supabase } from "@/supabase/supabaseClient";

export default function DriverProfile() {
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [gcashInput, setGcashInput] = useState("");
  const [editMode, setEditMode] = useState(false);
  const router = useRouter();

  const fetchDriver = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("drivers")
        .select("*")
        .eq("driver_id", user.id)
        .single();

      if (error) throw error;
      setUserData(data);
      setGcashInput(data?.gcash_number || "");
    } catch (err) {
      console.error("Error fetching driver:", err);
      Alert.alert("Error", "Could not load driver profile.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDriver();
  }, []);

  const maskNumber = (num: string) =>
    num ? num.replace(/.(?=.{4})/g, "•") : "";

  const handleSaveGcash = async () => {
    if (!gcashInput || gcashInput.length < 11) {
      Alert.alert("Invalid Input", "Please enter a valid GCash number.");
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from("drivers")
      .update({ gcash_number: gcashInput })
      .eq("driver_id", user.id);

    if (error) {
      Alert.alert("Error", "Failed to update GCash number.");
    } else {
      Alert.alert("Success", "GCash number updated!");
      setEditMode(false);
      fetchDriver();
    }
  };

  const handleLogout = () => {
    Alert.alert(
      "Confirm Logout",
      "Are you sure you want to log out?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Logout",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase.auth.signOut();
              if (error) throw error;

              await SecureStore.deleteItemAsync("access_token");
              await SecureStore.deleteItemAsync("refresh_token");
              await SecureStore.deleteItemAsync("pin");

              router.replace("/SplashScreen");
            } catch (err) {
              console.error("Logout error:", err);
              Alert.alert(
                "Logout failed",
                "Something went wrong during logout."
              );
            }
          },
        },
      ],
      { cancelable: true }
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* HEADER CARD */}
      <View style={styles.headerCard}>
        <Image
          source={
            userData?.plate_image_url
              ? { uri: userData.plate_image_url }
              : require("@/assets/images/profile.jpg")
          }
          style={styles.profileImage}
        />
        <View style={styles.profileDetails}>
          {loading ? (
            <ActivityIndicator color="white" />
          ) : userData ? (
            <>
              <Text style={styles.profileName}>
                {userData.first_name} {userData.last_name}
              </Text>
              <Text style={styles.profileSub}>
                Plate No: {userData.plate_no}
              </Text>
              <Text style={styles.profileSub}>{userData.email}</Text>
              <View style={styles.verifyRow}>
                <Ionicons name="checkmark-circle" size={14} color="white" />
                <Text style={styles.verifiedText}> Driver Verified </Text>
              </View>
            </>
          ) : (
            <Text style={styles.profileName}>No driver data</Text>
          )}
        </View>
        <Ionicons name="chevron-forward" size={20} color="white" />
      </View>

      {/* CONTENT */}
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* GCash Setup */}
        <TouchableOpacity style={styles.card} onPress={() => setEditMode(!editMode)}>
          <View style={styles.cardRow}>
            <Ionicons name="wallet-outline" size={20} color="#5C2928" />
            <Text style={styles.cardText}>
              {userData?.gcash_number
                ? `GCash: ${maskNumber(userData.gcash_number)}`
                : "Add GCash Number"}
            </Text>
          </View>
          <Ionicons
            name={editMode ? "chevron-up" : "chevron-down"}
            size={18}
            color="#5C2928"
          />
        </TouchableOpacity>

        {editMode && (
          <View style={styles.editBox}>
            <TextInput
              style={styles.input}
              placeholder="Enter GCash Number"
              keyboardType="phone-pad"
              value={gcashInput}
              onChangeText={setGcashInput}
            />
            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleSaveGcash}
            >
              <Text style={styles.saveButtonText}>Save</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Cash Out */}
        <TouchableOpacity
          style={styles.card}
          onPress={() => {
            if (!userData?.profit || userData.profit <= 0) {
              Alert.alert(
                "Insufficient profit",
                "You don't have enough profit to cash out."
              );
              return;
            }
            if (!userData?.gcash_number) {
              Alert.alert(
                "No GCash Found",
                "Please set your GCash number first."
              );
              return;
            }
            router.push({
              pathname: "/drivers/payoutscreen",
              params: { profit: userData.profit },
            });
          }}
        >
          <View style={styles.cardRow}>
            <Ionicons name="cash-outline" size={20} color="#5C2928" />
            <Text style={styles.cardText}>Cash Out</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#5C2928" />
        </TouchableOpacity>

        {/* Terms */}
        <TouchableOpacity style={styles.card}>
          <View style={styles.cardRow}>
            <Ionicons name="document-text-outline" size={20} color="#5C2928" />
            <Text style={styles.cardText}>Terms and Conditions</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#5C2928" />
        </TouchableOpacity>

        {/* PIN */}
        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push("/setpin")}
        >
          <View style={styles.cardRow}>
            <Ionicons name="key-outline" size={20} color="#5C2928" />
            <Text style={styles.cardText}>
              {userData?.pin ? "Update Access PIN" : "Set Access PIN"}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#5C2928" />
        </TouchableOpacity>

        {/* Divider */}
        <View style={styles.divider} />

        {/* Logout */}
        <TouchableOpacity style={styles.card} onPress={handleLogout}>
          <View style={styles.cardRow}>
            <Ionicons name="log-out-outline" size={20} color="#d32f2f" />
            <Text style={[styles.cardText, { color: "#d32f2f" }]}>Log Out</Text>
          </View>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F2F4F8" },
  headerCard: {
    backgroundColor: "#5C2928",
    padding: 16,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    margin: 16,
  },
  profileImage: { width: 60, height: 60, borderRadius: 30, marginRight: 12 },
  profileDetails: { flex: 1 },
  profileName: { color: "white", fontSize: 16, fontWeight: "bold" },
  profileSub: { color: "#ccc", fontSize: 12, marginTop: 2 },
  verifyRow: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  verifiedText: { color: "white", fontSize: 12 },
  scrollArea: { flex: 1 },
  scrollContainer: { paddingHorizontal: 16, paddingBottom: 20 },
  card: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  cardRow: { flexDirection: "row", alignItems: "center" },
  cardText: { fontSize: 14, fontWeight: "500", marginLeft: 10, color: "#333" },
  divider: { height: 1, backgroundColor: "#ccc", marginVertical: 20 },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 10,
    marginVertical: 10,
  },
  editBox: {
    backgroundColor: "#fff",
    padding: 14,
    marginBottom: 12,
    borderRadius: 10,
  },
  saveButton: {
    backgroundColor: "#5C2928",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  saveButtonText: {
    color: "#fff",
    fontWeight: "bold",
  },
});
