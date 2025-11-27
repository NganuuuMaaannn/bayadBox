import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState, useCallback } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@/supabase/supabaseClient";
import AsyncStorage from "@react-native-async-storage/async-storage";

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
  const [tripsByDate, setTripsByDate] = useState<Record<string, TripWithRFID[]>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const landmarkCache = new Map<string, string>();

  /** Reverse geocode (cached) */
  const getLandmarkName = async (lat: number, lng: number): Promise<string> => {
    const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    if (landmarkCache.has(key)) return landmarkCache.get(key)!;
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
        { headers: { "User-Agent": "BayadBox/1.0", "Accept-Language": "en" } }
      );
      if (!res.ok) return "Unknown";
      const data = await res.json();
      const name = data.display_name?.split(",")[0] || "Unknown";
      landmarkCache.set(key, name);
      return name;
    } catch {
      return "Unknown";
    }
  };

  /** Fetch driver's trips + RFID + landmarks */
  const CACHE_KEY = "driver:tripLogs";

  const fetchTrips = useCallback(async (isRefreshing = false) => {
    try {
      if (!isRefreshing) setLoading(true);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: tripData, error } = await supabase
        .from("trips")
        .select("*")
        .eq("driver_id", user.id)
        .order("created_at", { ascending: false });

      if (error || !tripData) return;

      const commuterIds = [...new Set(tripData.map((t) => t.commuter_id))];
      const { data: commuterData } = await supabase
        .from("rfid_cards")
        .select("commuter_id, rfid_tag")
        .in("commuter_id", commuterIds);

      for (const trip of tripData) {
        const commuter = commuterData?.find((c) => c.commuter_id === trip.commuter_id);
        trip.rfid = commuter?.rfid_tag || "Unknown";
        if (trip.start_lat && trip.start_lng)
          trip.start_name = await getLandmarkName(trip.start_lat, trip.start_lng);
        if (trip.end_lat && trip.end_lng)
          trip.end_name = await getLandmarkName(trip.end_lat, trip.end_lng);
      }

      const grouped: Record<string, TripWithRFID[]> = {};
      for (const trip of tripData) {
        const dateKey = new Date(trip.created_at).toLocaleDateString("en-US", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        });
        if (!grouped[dateKey]) grouped[dateKey] = [];
        grouped[dateKey].push(trip);
      }

      // 🧠 Check if there’s any difference from cached data
      const cached = await AsyncStorage.getItem(CACHE_KEY);
      const cachedJSON = cached ? JSON.parse(cached) : null;
      const newDataString = JSON.stringify(grouped);
      const oldDataString = JSON.stringify(cachedJSON);

      if (newDataString !== oldDataString) {
        await AsyncStorage.setItem(CACHE_KEY, newDataString);
        console.log("📝 Updated trip cache (data changed)");
        setTripsByDate(grouped);
      } else {
        console.log("✅ Cache already up to date");
      }
    } catch (err) {
      console.error("Fetch trips failed:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  /** Realtime updates */
  useEffect(() => {
    let channel: any = null;

    (async () => {
      // 🧠 1. Load cache immediately (instant UI)
      const cached = await AsyncStorage.getItem(CACHE_KEY);
      if (cached) {
        try {
          setTripsByDate(JSON.parse(cached));
          setLoading(false);
          console.log("✅ Loaded trips from cache instantly");
        } catch {
          console.warn("⚠️ Failed to parse cached trips");
        }
      } else {
        // If no cache, show loader
        setLoading(true);
      }

      // 🧩 2. Load Supabase user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      // 🧩 3. Subscribe to realtime changes (insert/update/delete)
      channel = supabase
        .channel("realtime-tap-inout")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "trips", filter: `driver_id=eq.${user.id}` },
          async (payload) => {
            console.log("🔁 Trip change detected:", payload.eventType);

            // Load latest trips (only once per change)
            await fetchTrips(true);
          }
        )
        .subscribe();

      // 🧩 4. If no cache exists (first login), do initial fetch
      if (!cached) {
        await fetchTrips();
      }
    })();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [fetchTrips]);

  /** Manual refresh */
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchTrips();
    setRefreshing(false);
  }, [fetchTrips]);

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
          <Text style={styles.headerTitle}>Tap-In / Tap-Out Logs</Text>
          <Text style={styles.subHeader}>As of {new Date().toLocaleDateString()}</Text>
        </View>
        <Ionicons name="card" style={styles.titleIcon} />
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#5C2928" />
          <Text style={{ color: "#5C2928", marginTop: 8 }}>Loading trips please wait...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scrollArea}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#5C2928"
            />
          }
          contentContainerStyle={[
            styles.scrollContainer, { paddingBottom: insets.bottom + (insets.bottom > 0 ? 80 : 120) }
          ]}
        >
          {Object.keys(tripsByDate).length === 0 ? (
            <Text style={{ textAlign: "center", marginTop: 40, color: "#777" }}>No trips found.</Text>
          ) : (
            Object.entries(tripsByDate).map(([date, dayTrips]) => (
              <View key={date} style={{ marginBottom: 18 }}>
                {/* Date Header */}
                <Text style={styles.dateHeader}>{date}</Text>

                {dayTrips.map((trip, index) => (
                  <View key={trip.trip_id || index} style={styles.logCard}>
                    {/* Left Section */}
                    <View style={styles.leftSection}>
                      <View style={styles.row}>
                        <Ionicons name="person-circle" size={40} color="black" style={styles.avatar} />
                        <View>
                          <Text style={styles.rfid}>RFID: {trip.rfid}</Text>
                          <Text style={styles.fare}>PHP {trip.fare_amount?.toFixed(2) || "N/A"}</Text>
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

                    {/* Right Section */}
                    <View style={styles.rightSection}>
                      <View style={styles.block}>
                        <Text style={styles.label}>Tap-In</Text>
                        <View style={styles.rowBetween}>
                          <Text style={styles.time}>{formatTime(trip.created_at)}</Text>
                          <Text style={styles.terminal} numberOfLines={1} ellipsizeMode="tail">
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
                          <Text style={styles.terminal} numberOfLines={1} ellipsizeMode="tail">
                            {trip.end_name}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F2F4F8" },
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
  titleIcon: { color: "#fff", fontSize: 28 },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center", marginTop: -100 },
  scrollArea: { flex: 1 },
  scrollContainer: { paddingHorizontal: 16 },
  dateHeader: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#5C2928",
    marginBottom: 8,
    marginLeft: 4,
  },
  logCard: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    elevation: 3,
  },
  leftSection: { flex: 1, paddingRight: 12 },
  rightSection: { flex: 1, paddingLeft: 12, borderLeftWidth: 1, borderLeftColor: "#eee" },
  row: { flexDirection: "row", alignItems: "center" },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rfid: { fontWeight: "bold", fontSize: 13 },
  fare: { fontSize: 13, color: "#444" },
  statusBox: { marginTop: 10, paddingVertical: 6, borderRadius: 6, alignItems: "center", width: "100%" },
  pending: { backgroundColor: "red" },
  completed: { backgroundColor: "green" },
  statusText: { color: "#fff", fontWeight: "bold", fontSize: 12 },
  label: { fontWeight: "bold", fontSize: 13 },
  time: { fontSize: 13, fontWeight: "500" },
  terminal: {
    fontSize: 12,
    color: "#666",
    fontStyle: "italic",
    flexShrink: 1,
    maxWidth: "60%",
  },
  divider: { height: 1, backgroundColor: "#eee", marginVertical: 6 },
  avatar: { marginRight: 6 },
  block: { marginBottom: 5 },
});
