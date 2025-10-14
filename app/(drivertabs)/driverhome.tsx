import { Entypo, Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState, useCallback } from "react";
import {
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Alert,
  RefreshControl,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@/supabase/supabaseClient";

export default function DriverHome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [trips, setTrips] = useState<any[]>([]);
  const [todayFare, setTodayFare] = useState<number>(0);
  const landmarkCache = new Map<string, string>();

  /** 🌍 Reverse geocode (same as tap-in/out) */
  const getLandmarkName = async (lat: number, lng: number): Promise<string> => {
    const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    if (landmarkCache.has(key)) return landmarkCache.get(key)!;

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
        {
          headers: {
            "User-Agent": "BayadBox/1.0 (https://bayadbox.app)",
            "Accept-Language": "en",
          },
        }
      );

      if (!res.ok) return "Unknown";

      const text = await res.text();
      const data = JSON.parse(text);
      const place = data.display_name?.split(",")[0] || "Unknown";

      landmarkCache.set(key, place);
      return place;
    } catch {
      return "Unknown";
    }
  };

  /** 🔹 Fetch driver info */
  const fetchDriver = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setUserData(null);
        return;
      }

      const { data, error } = await supabase
        .from("drivers")
        .select("*")
        .eq("driver_id", user.id)
        .single();

      if (error) throw error;
      setUserData(data);
    } catch (err) {
      console.error("❌ Error fetching driver:", err);
      Alert.alert("Error", "Could not load driver profile.");
    }
  };

  /** 🚖 Fetch recent trips and calculate today's fare */
  const fetchTrips = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: tripData, error } = await supabase
        .from("trips")
        .select("*")
        .eq("driver_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      if (!tripData || tripData.length === 0) {
        setTrips([]);
        setTodayFare(0);
        return;
      }

      const commuterIds = [...new Set(tripData.map((t) => t.commuter_id))];
      const { data: commuterData } = await supabase
        .from("commuters")
        .select("commuter_id, rfid")
        .in("commuter_id", commuterIds);

      const merged = await Promise.all(
        tripData.map(async (trip) => {
          const commuter = commuterData?.find((c) => c.commuter_id === trip.commuter_id);
          const startName =
            trip.start_lat && trip.start_lng
              ? await getLandmarkName(trip.start_lat, trip.start_lng)
              : "No Data";
          const endName =
            trip.status === "pending" || !trip.end_lat || !trip.end_lng
              ? "N/A"
              : await getLandmarkName(trip.end_lat, trip.end_lng);    

          return {
            ...trip,
            rfid: commuter?.rfid || "Unknown",
            start_name: startName,
            end_name: endName,
          };
        })
      );

      setTrips(merged);

      // 🎯 Calculate today's total fare
      const today = new Date().toISOString().split("T")[0];
      const todayTrips = tripData.filter(
        (t) => t.created_at && t.created_at.startsWith(today)
      );
      const totalFare = todayTrips.reduce(
        (sum, t) => sum + (t.fare_amount || 0),
        0
      );
      setTodayFare(totalFare);
    } catch (err) {
      console.error("❌ Error fetching trips:", err);
    }
  };

  /** 🧾 Refresh handler */
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    Promise.all([fetchDriver(), fetchTrips()]).finally(() => setRefreshing(false));
  }, []);

  /** 🟢 Initial fetch */
  useEffect(() => {
    (async () => {
      setLoading(true);
      await Promise.all([fetchDriver(), fetchTrips()]);
      setLoading(false);
    })();
  }, []);

  const formatTime = (timestamp: string) => {
    if (!timestamp) return "N/A";
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const handleTapInTapOut = () => router.replace("/(drivertabs)/drivertapintapout");
  const handleSummary = () => router.replace("/(drivertabs)/driversummary");

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>BayadBox Driver</Text>
          {loading ? (
            <ActivityIndicator color="white" />
          ) : userData ? (
            <Text style={styles.subHeader}>Unit Plate#: {userData.plate_no}</Text>
          ) : (
            <Text style={styles.subHeader}>No Plate #</Text>
          )}
        </View>

        <View style={styles.statusContainer}>
          <Entypo style={styles.titleIcon} name="dot-single" />
          <Text style={styles.onlineText}>Online</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[styles.scrollContainer, { paddingBottom: insets.bottom + 80 }]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#5C2928" colors={["#5C2928"]} />
        }
      >
        {/* Tap-In / Tap-Out Log */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Tap-In / Tap-Out Log</Text>
            <TouchableOpacity onPress={handleTapInTapOut}>
              <Text style={styles.seeAll}>SEE ALL</Text>
            </TouchableOpacity>
          </View>

          {loading ? (
            <ActivityIndicator color="#5C2928" />
          ) : trips.length === 0 ? (
            <Text style={{ textAlign: "center", marginTop: 40, color: "#777" }}>No trips found.</Text>
          ) : (
            trips.slice(0, 3).map((trip, index) => (
              <View key={trip.trip_id || index} style={styles.logCard}>
                <View style={styles.leftSection}>
                  <View style={styles.row}>
                    <Ionicons name="person-circle" size={40} color="black" style={styles.avatar} />
                    <View>
                      <Text style={styles.rfid}>RFID: {trip.rfid}</Text>
                      <Text style={styles.fare}>₱ {trip.fare_amount?.toFixed(2) || "N/A"}</Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.statusBox,
                      trip.status === "pending" ? styles.pending : styles.completed,
                    ]}
                  >
                    <Text style={styles.statusText}>
                      {trip.status === "pending" ? "Pending Tap-Out" : "Completed"}
                    </Text>
                  </View>
                </View>

                <View style={styles.rightSection}>
                  <View style={styles.block}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.label}>Tap-In</Text>
                    </View>
                    <View style={styles.rowBetween}>
                      <Text style={styles.time}>{formatTime(trip.created_at)}</Text>
                      <Text style={[styles.terminal, { fontStyle: "italic" }]}>
                        {trip.start_name}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.divider} />

                  <View style={styles.block}>
                    <Text style={styles.label}>Tap-Out</Text>
                    <View style={styles.rowBetween}>
                      <Text
                        style={[
                          styles.time,
                          trip.status === "pending" ? { color: "red" } : { color: "black" },
                        ]}
                      >
                        {trip.status === "pending" ? "Pending" : formatTime(trip.updated_at)}
                      </Text>
                      <Text style={[styles.terminal, { fontStyle: "italic" }]}>
                        {trip.end_name}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            ))
          )}
        </View>

        {/* Summary Section (Dynamic Fare Calculated) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Summary</Text>
            <TouchableOpacity onPress={handleSummary}>
              <Text style={styles.seeAll}>SEE ALL</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>
                Date: {new Date().toLocaleDateString()}
              </Text>
              <Text style={styles.summaryValue}>Fare Calculated</Text>
              <Text style={styles.summaryFare}>
                ₱ {todayFare.toFixed(2)}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/* 🎨 Styles */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F2F4F8" },
  scrollArea: { flex: 1 },
  scrollContainer: { paddingHorizontal: 16, paddingBottom: 20 },
  header: {
    backgroundColor: "#5C2928",
    padding: 20,
    borderRadius: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    margin: 16,
  },
  headerTitle: { fontSize: 20, fontWeight: "bold", color: "#fff" },
  subHeader: { color: "#fff", fontSize: 10, marginTop: 2 },
  statusContainer: { flexDirection: "row", alignItems: "center" },
  titleIcon: { color: "limegreen", fontSize: 20, marginRight: 1 },
  onlineText: { color: "limegreen", fontWeight: "bold" },
  section: { marginTop: 0 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  sectionTitle: { fontWeight: "bold", fontSize: 16 },
  seeAll: { color: "#5C2928", fontWeight: "bold" },
  logCard: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    elevation: 3,
  },
  leftSection: { flex: 1, paddingRight: 12 },
  row: { flexDirection: "row", alignItems: "center" },
  avatar: { marginRight: 6 },
  rfid: { fontWeight: "bold", fontSize: 13 },
  fare: { fontSize: 13, color: "#444" },
  statusBox: {
    marginTop: 14,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  pending: { backgroundColor: "red" },
  completed: { backgroundColor: "green" },
  statusText: { color: "#fff", fontWeight: "bold", fontSize: 12 },
  rightSection: { flex: 1, paddingLeft: 12, borderLeftWidth: 1, borderLeftColor: "#eee" },
  block: { marginBottom: 6 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  label: { fontWeight: "bold", fontSize: 13 },
  time: { fontSize: 13, fontWeight: "500" },
  terminal: { fontSize: 12, color: "#666" },
  divider: { height: 1, backgroundColor: "#eee", marginVertical: 6 },
  summaryRow: { flexDirection: "row", gap: 10 },
  summaryCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 12,
    elevation: 3,
  },
  summaryLabel: { fontSize: 12, color: "#666", marginBottom: 20 },
  summaryValue: { fontSize: 14, fontWeight: "bold", marginVertical: 4 },
  summaryFare: { fontSize: 18, fontWeight: "bold", color: "#000" },
});
