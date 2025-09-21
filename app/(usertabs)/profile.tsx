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
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import * as SecureStore from "expo-secure-store";
import { supabase } from "@/supabase/supabaseClient";

export default function TripHistoryScreen() {
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (!user) {
          setLoading(false);
          return;
        }

        // fetch commuter record linked to this user
        const { data, error } = await supabase
          .from("commuters")
          .select("*")
          .eq("commuter_id", user.id)
          .maybeSingle();

        if (error) throw error;
        if (data) setUserData(data);
      } catch (err) {
        console.error("Error fetching user data:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, []);

  const handleLogout = async () => {
    Alert.alert(
      "Confirm Logout",
      "Are you sure you want to log out?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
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
              Alert.alert("Error", "Could not log out. Please try again.");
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
            userData?.id_image_url
              ? { uri: userData.id_image_url }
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
              <Text style={styles.profileSub}>RFID: {userData.rfid ?? "N/A"}</Text>
              <Text style={styles.profileSub}>{userData.email}</Text>
              <View style={styles.verifyRow}>
                <Ionicons name="checkmark-circle" size={14} color="white" />
                <Text style={styles.verifiedText}>
                  {userData.id_type !== "Regular"
                    ? `${userData.id_type} Verified`
                    : "Regular Commuter"}
                </Text>
              </View>
            </>
          ) : (
            <Text style={styles.profileName}>No user data</Text>
          )}
        </View>
        <Ionicons name="chevron-forward" size={20} color="white" />
      </View>

      {/* CONTENT CARDS */}
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[
          styles.scrollContainer,
          { paddingBottom: insets.bottom + 70 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Settings */}
        <TouchableOpacity style={styles.card}>
          <View style={styles.cardRow}>
            <Ionicons name="settings-outline" size={20} color="#5C2928" />
            <Text style={styles.cardText}>Settings</Text>
          </View>
          <Ionicons name="chevron-down" size={18} color="#5C2928" />
        </TouchableOpacity>

        {/* Terms */}
        <TouchableOpacity style={styles.card}>
          <View style={styles.cardRow}>
            <Ionicons name="document-text-outline" size={20} color="#5C2928" />
            <Text style={styles.cardText}>Terms and Conditions</Text>
          </View>
          <Ionicons name="chevron-down" size={18} color="#5C2928" />
        </TouchableOpacity>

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
          <Ionicons name="chevron-down" size={18} color="#5C2928" />
        </TouchableOpacity>

        {/* Divider */}
        <View style={styles.divider} />

        {/* Logout */}
        <TouchableOpacity style={styles.card} onPress={handleLogout}>
          <View style={styles.cardRow}>
            <Ionicons name="log-out-outline" size={20} color="#5C2928" />
            <Text style={styles.cardText}>Log Out</Text>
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
  profileImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: 12,
  },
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
});
