import { supabase } from "@/supabase/supabaseClient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState, useCallback } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  RefreshControl,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

export default function EditProfileScreen() {
  const router = useRouter();
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const insets = useSafeAreaInsets();

  /** Fetch user data from Supabase */
  const fetchUser = useCallback(async () => {
    try {
      setLoading(true);
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) {
        setUserData(null);
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
      .from("commuters")
      .select(`
        commuter_id,
        first_name,
        last_name,
        email,
        rfid_cards (
          rfid_tag,
          card_type,
          balance,
          activated_at
        )
      `)
      .eq("commuter_id", user.id)
      .maybeSingle();
    

      if (error) throw error;
      setUserData(data);
      console.log(userData?.rfid_cards)
    } catch (err) {
      console.error("Error fetching user data:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchUser();
  }, [fetchUser]);

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerText}>Profile</Text>
        <Ionicons style={styles.titleIcon} name="card" />
      </View>

      {/* PROFILE IMAGE */}
      <View style={styles.profileSection}>
        <Image
          source={require("@/assets/images/profile.jpg")}
          style={styles.profileImage}
        />
        <TouchableOpacity>
          <Text style={styles.changePhotoText}>Change photo</Text>
        </TouchableOpacity>
      </View>

      {/* SCROLL CONTENT + REFRESH CONTROL */}
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={{
          paddingBottom: insets.bottom + 60,
          paddingHorizontal: 20,
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#5C2928" />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.detailContainer}>
          {loading ? (
            <ActivityIndicator color="#5C2928" />
          ) : userData ? (
            <>
              <View style={styles.detailRow}>
                <Text style={styles.label}>Name</Text>
                <Text style={styles.value}>
                  {userData.first_name} {userData.last_name}
                </Text>
              </View>

              <View style={styles.detailRow}>
                <Text style={styles.label}>Email</Text>
                <Text style={styles.value}>{userData.email}</Text>
              </View>

              <View style={styles.detailRow}>
                <Text style={styles.label}>RFID</Text>
                <Text style={styles.rfidValue}>{userData?.rfid_cards?.[0]?.rfid_tag ?? "N/A"}</Text>
              </View>

              <View style={styles.detailRow}>
                <Text style={styles.label}>ID Type</Text>
                <Text style={styles.value}>
                  {userData?.rfid_cards?.[0]?.card_type !== "Regular"
                    ? `${userData?.rfid_cards?.[0]?.card_type} Commuter`
                    : "Regular Commuter"}
                </Text>
              </View>
            </>
          ) : (
            <Text style={styles.profileName}>No user data</Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F2F4F8" },
  header: {
    backgroundColor: "#5C2928",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 90,
    borderRadius: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    margin: 16,
  },
  backButton: { marginRight: 10 },
  headerText: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "bold",
    flex: 1,
    textAlign: "center",
  },
  titleIcon: { color: "white", fontSize: 26 },
  profileSection: { alignItems: "center", marginTop: -80 },
  profileImage: {
    width: 125,
    height: 125,
    borderRadius: 80,
    borderWidth: 4,
    borderColor: "#fff",
    backgroundColor: "#ddd",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  changePhotoText: {
    marginTop: 8,
    color: "#5C2928",
    fontWeight: "600",
    fontSize: 14,
  },
  scrollArea: { flex: 1 },
  detailContainer: { marginTop: 40, gap: 25 },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: { fontSize: 18, color: "#000", fontWeight: "400" },
  value: { fontSize: 18, color: "#000", fontWeight: "600" },
  rfidValue: { fontSize: 18, color: "grey", fontWeight: "500" },
  profileName: { color: "black", fontSize: 16, fontWeight: "bold" },
});
