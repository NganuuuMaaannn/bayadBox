import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@/supabase/supabaseClient";

interface Trip {
  trip_id: string;
  commuter_id: string;
  driver_id: string;
  start_lat: number | null;
  start_lng: number | null;
  end_lat: number | null;
  end_lng: number | null;
  total_distance: number | null;
  fare_amount: number | null;
  status: string;
  created_at: string;
  updated_at: string;
  passenger_count: number;
}

interface TripWithRFID extends Trip {
  rfid?: string | null;
  start_name?: string;
  end_name?: string;
}

export default function DriverTapInTapOut() {
  const insets = useSafeAreaInsets();
  const [trips, setTrips] = useState<TripWithRFID[]>([]);
  const [loading, setLoading] = useState(true);
  const landmarkCache = new Map<string, string>(); // 🧠 cache to avoid duplicate lookups

  /** 🌍 Reverse geocode to get readable location name */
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
  
      if (!res.ok) {
        console.warn("⚠️ Nominatim response not OK:", res.status);
        return "Unknown";
      }
  
      const text = await res.text();
      try {
        const data = JSON.parse(text);
        if (data && data.display_name) {
          const place = data.display_name.split(",")[0];
          landmarkCache.set(key, place);
          return place;
        }
      } catch (parseErr) {
        console.warn("⚠️ Failed to parse geocode JSON:", parseErr, text.slice(0, 100));
      }
    } catch (err) {
      console.error("⚠️ Reverse geocoding failed:", err);
    }
  
    return "Unknown";
  };
  

  /** 🔁 Fetch trips and RFID + landmarks */
  const fetchTrips = async () => {
    try {
      setLoading(true);
  
      // 🧭 Get the logged-in driver
      const {
        data: { user },
      } = await supabase.auth.getUser();
  
      if (!user) {
        console.warn("⚠️ No logged-in driver found");
        setTrips([]);
        return;
      }
  
      // 1️⃣ Fetch trips belonging to this driver only
      const { data: tripData, error: tripError } = await supabase
        .from("trips")
        .select("*")
        .eq("driver_id", user.id)
        .order("created_at", { ascending: false });
  
      if (tripError) {
        console.error("❌ Error fetching trips:", tripError.message);
        return;
      }
  
      if (!tripData || tripData.length === 0) {
        setTrips([]);
        return;
      }
  
      // 2️⃣ Get unique commuter_ids
      const commuterIds = [...new Set(tripData.map((t) => t.commuter_id))];
  
      // 3️⃣ Fetch corresponding commuters (for RFID)
      const { data: commuterData, error: commuterError } = await supabase
        .from("commuters")
        .select("commuter_id, rfid")
        .in("commuter_id", commuterIds);
  
      if (commuterError) {
        console.error("⚠️ Error fetching commuters:", commuterError.message);
      }
  
      // 4️⃣ Merge + Reverse Geocode
      const merged = await Promise.all(
        tripData.map(async (trip) => {
          const commuter = commuterData?.find(
            (c) => c.commuter_id === trip.commuter_id
          );
  
          const startName =
            trip.start_lat && trip.start_lng
              ? await getLandmarkName(trip.start_lat, trip.start_lng)
              : "No Data";
  
          const endName =
            trip.end_lat && trip.end_lng
              ? await getLandmarkName(trip.end_lat, trip.end_lng)
              : "No Data";
  
          return {
            ...trip,
            rfid: commuter?.rfid || "Unknown",
            start_name: startName,
            end_name: endName,
          };
        })
      );
  
      setTrips(merged);
    } catch (err) {
      console.error("⚠️ Unexpected error:", err);
    } finally {
      setLoading(false);
    }
  };  

  useEffect(() => {
    fetchTrips();
  }, []);

  const formatTime = (timestamp: string) => {
    if (!timestamp) return "N/A";
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Tap-In/Tap-Out Logs</Text>
          <Text style={styles.subHeader}>
            As of {new Date().toLocaleDateString()}
          </Text>
        </View>
        <Ionicons style={styles.titleIcon} name="card" />
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="large" color="#5C2928" />
          <Text style={{ color: "#5C2928", marginTop: 8 }}>Loading trips...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={[
            styles.scrollContainer,
            { paddingBottom: insets.bottom + (insets.bottom > 0 ? 80 : 120) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.section}>
            {trips.length === 0 ? (
              <Text style={{ textAlign: "center", marginTop: 40, color: "#777" }}>
                No trips found.
              </Text>
            ) : (
              trips.map((trip, index) => (
                <View key={trip.trip_id || index} style={styles.logCard}>
                  {/* Left Section */}
                  <View style={styles.leftSection}>
                    <View style={styles.row}>
                      <Ionicons
                        name="person-circle"
                        size={40}
                        color="black"
                        style={styles.avatar}
                      />
                      <View>
                        <Text style={styles.rfid}>RFID: {trip.rfid}</Text>
                        <Text style={styles.fare}>
                          ₱ {trip.fare_amount?.toFixed(2) || "N/A"}
                        </Text>
                      </View>
                    </View>

                    <View
                      style={[
                        styles.statusBox,
                        trip.status === "pending" ? styles.pending : styles.completed,
                      ]}
                    >
                      <Text style={styles.statusText}>
                        {trip.status === "pending"
                          ? "Pending Tap-Out"
                          : "Completed"}
                      </Text>
                    </View>
                  </View>

                  {/* Right Section */}
                  <View style={styles.rightSection}>
                    {/* Tap-In */}
                    <View style={styles.block}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.label}>Tap-In</Text>
                      </View>
                      <View style={styles.rowBetween}>
                        <Text style={styles.time}>
                          {formatTime(trip.created_at)}
                        </Text>
                        <Text
                          style={[
                            styles.terminal,
                            { fontStyle: "italic", color: "#444" },
                          ]}
                        >
                          {trip.start_name}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.divider} />

                    {/* Tap-Out */}
                    <View style={styles.block}>
                      <Text style={styles.label}>Tap-Out</Text>
                      <View style={styles.rowBetween}>
                        <Text
                          style={[
                            styles.time,
                            trip.status === "pending"
                              ? { color: "red" }
                              : { color: "black" },
                          ]}
                        >
                          {trip.status === "pending"
                            ? "Pending"
                            : formatTime(trip.updated_at)}
                        </Text>
                        <Text
                          style={[
                            styles.terminal,
                            { fontStyle: "italic", color: "#444" },
                          ]}
                        >
                          {trip.end_name}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

/* 🧩 same styles */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F2F4F8" },
  scrollContainer: { paddingHorizontal: 16, paddingBottom: 20 },
  scrollArea: { flex: 1 },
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
  subHeader: { color: "white", fontSize: 10, fontWeight: "bold", marginTop: 5 },
  titleIcon: { color: "white", fontSize: 28, flexDirection: "row" },
  section: { marginTop: 0 },
  logCard: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    elevation: 3,
    shadowOpacity: 0.2,
    shadowRadius: 0.3,
  },
  leftSection: {
    flex: 1,
    flexDirection: "column",
    alignItems: "flex-start",
    paddingRight: 12,
  },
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
  statusText: { color: "#fff", fontWeight: "bold", fontSize: 12 },
  completed: { backgroundColor: "green" },
  rightSection: {
    flex: 1,
    paddingLeft: 12,
    borderLeftWidth: 1,
    borderLeftColor: "#eee",
  },
  block: { marginBottom: 6 },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: { fontWeight: "bold", fontSize: 13 },
  time: { fontSize: 13, fontWeight: "500" },
  terminal: { fontSize: 12, color: "#666" },
  divider: { height: 1, backgroundColor: "#eee", marginVertical: 6 },
});
