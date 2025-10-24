import { Entypo, Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState, useCallback, useRef } from "react";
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
import { AppState } from "react-native";

// 🧩 Define Trip type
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
  start_name?: string;
  end_name?: string;
  rfid?: string;
}

export default function DriverHome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [todayFare, setTodayFare] = useState<number>(0);
  const landmarkCache = new Map<string, string>();
  const processedTrips = useRef(new Set<string>());

  /** 🌍 Reverse geocode with caching */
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

  /** 👤 Fetch driver profile */
  const fetchDriver = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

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

  /** 🚖 Fetch trips + calculate fare */
  const [dailyFares, setDailyFares] = useState<Record<string, { totalFare: number; commuters: string[] }>>({});

  /** 🚖 Fetch trips + daily fares + landmarks (optimized for speed) */
  const fetchTrips = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // ✅ Fetch only the latest 20 trips for performance
      const { data: tripData, error } = await supabase
        .from("trips")
        .select("*")
        .eq("driver_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (error || !tripData) {
        setTrips([]);
        setDailyFares({});
        setTodayFare(0);
        return;
      }

      // ✅ Fetch commuters (for RFIDs)
      const commuterIds = [...new Set(tripData.map((t) => t.commuter_id))];
      const { data: commuterData } = await supabase
        .from("commuters")
        .select("commuter_id, rfid")
        .in("commuter_id", commuterIds);

      // ⚡ Show immediately while resolving landmarks later
      const initialTrips = tripData.slice(0, 3).map((trip) => {
        const commuter = commuterData?.find((c) => c.commuter_id === trip.commuter_id);
        return {
          ...trip,
          rfid: commuter?.rfid || "Unknown",
          start_name: "Loading...",
          end_name: trip.status === "pending" ? "Pending" : "Loading...",
        };
      });

      setTrips(initialTrips);

      // 🚀 Resolve landmarks in the background
      const withLandmarks = await Promise.all(
        initialTrips.map(async (trip) => {
          const startName =
            trip.start_lat && trip.start_lng
              ? await getLandmarkName(trip.start_lat, trip.start_lng)
              : "No Data";
          const endName =
            trip.status === "pending" || !trip.end_lat || !trip.end_lng
              ? "N/A"
              : await getLandmarkName(trip.end_lat, trip.end_lng);
          return { ...trip, start_name: startName, end_name: endName };
        })
      );

      // ✅ Update trips once landmarks are fetched
      setTrips(withLandmarks);

      // 🎯 Group for summary
      const grouped: Record<string, { totalFare: number; commuters: string[] }> = {};
      for (const trip of tripData) {
        const dateKey = new Date(trip.created_at).toLocaleDateString();
        if (!grouped[dateKey]) grouped[dateKey] = { totalFare: 0, commuters: [] };

        if (trip.status === "completed" && trip.fare_amount) {
          grouped[dateKey].totalFare += trip.fare_amount;
        }

        if (!grouped[dateKey].commuters.includes(trip.commuter_id)) {
          grouped[dateKey].commuters.push(trip.commuter_id);
        }
      }

      // ✅ Keep only latest 3 days
      const sortedDates = Object.keys(grouped)
        .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())
        .slice(0, 3);

      const limitedFares: Record<string, { totalFare: number; commuters: string[] }> = {};
      sortedDates.forEach((d) => (limitedFares[d] = grouped[d]));

      setDailyFares(limitedFares);

      // ✅ Update today's fare
      const todayKey = new Date().toLocaleDateString();
      setTodayFare(grouped[todayKey]?.totalFare || 0);
    } catch (err) {
      console.error("❌ Error fetching trips:", err);
    }
  };

  /** 🔁 Pull-to-refresh */
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    Promise.all([fetchDriver(), fetchTrips()]).finally(() =>
      setRefreshing(false)
    );
  }, []);


  useEffect(() => {
    let channel: any;
    let appStateSubscription: any;
    let isMounted = true;

    const initRealtime = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // 🚀 Subscribe to trip inserts & updates for this driver
      channel = supabase
        .channel("driver-trips-realtime")
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "trips", filter: `driver_id=eq.${user.id}` },
          async (payload) => {
            const newTrip = payload.new as Trip;
            console.log("🆕 New tap-in detected:", newTrip.trip_id);

            // Fetch commuter’s RFID once
            const { data: commuter } = await supabase
              .from("commuters")
              .select("rfid")
              .eq("commuter_id", newTrip.commuter_id)
              .maybeSingle();

            // Add landmark names in background
            const startName =
              newTrip.start_lat && newTrip.start_lng
                ? await getLandmarkName(newTrip.start_lat, newTrip.start_lng)
                : "No Data";

            // 💾 Add new trip to top (limit 3)
            setTrips((prev) => {
              const updated = [
                {
                  ...newTrip,
                  rfid: commuter?.rfid || "Unknown",
                  start_name: startName,
                  end_name: "Pending",
                },
                ...prev,
              ].slice(0, 3);
              return updated;
            });
          }
        )
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "trips", filter: `driver_id=eq.${user.id}` },
          async (payload) => {
            const updatedTrip = payload.new as Trip;
            console.log("🔁 Trip updated:", updatedTrip.status);

            // Fetch landmarks for updated trip
            const endName =
              updatedTrip.end_lat && updatedTrip.end_lng
                ? await getLandmarkName(updatedTrip.end_lat, updatedTrip.end_lng)
                : "N/A";

            // 🔄 Update only that trip in the list
            setTrips((prev) =>
              prev.map((t) =>
                t.trip_id === updatedTrip.trip_id
                  ? { ...t, ...updatedTrip, end_name: endName }
                  : t
              )
            );

            // 💰 Update today’s fare if newly completed
            if (
              updatedTrip.status === "completed" &&
              updatedTrip.fare_amount &&
              !processedTrips.current.has(updatedTrip.trip_id)
            ) {
              processedTrips.current.add(updatedTrip.trip_id);
              setTodayFare((prev) => prev + Number(updatedTrip.fare_amount));
            }
          }
        )
        .subscribe((status) => console.log("📡 Realtime status:", status));
    };

    const cleanupRealtime = () => {
      if (channel) supabase.removeChannel(channel);
    };

    const setup = async () => {
      if (!isMounted) return;
      setLoading(true);
      await Promise.all([fetchDriver(), fetchTrips()]);
      await initRealtime();
      setLoading(false);
    };

    setup();

    // 🔁 Reconnect when app comes back to foreground
    appStateSubscription = AppState.addEventListener("change", async (state) => {
      if (state === "active") {
        console.log("📱 App resumed — reconnecting realtime...");
        cleanupRealtime();
        await initRealtime();
      }
    });

    return () => {
      isMounted = false;
      cleanupRealtime();
      appStateSubscription?.remove();
    };
  }, []);


  /** ⏰ Time formatter */
  const formatTime = (timestamp: string) => {
    if (!timestamp) return "N/A";
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  /** 🔗 Navigation */
  const handleTapInTapOut = () => router.replace("/(drivertabs)/drivertapintapout");
  const handleSummary = () => router.replace("/(drivertabs)/driversummary");

  /** 🖼️ UI */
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
        contentContainerStyle={[styles.scrollContainer, { paddingBottom: insets.bottom + (insets.bottom > 0 ? 80 : 120) }]}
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
            trips.map((trip) => (
              <View key={trip.trip_id} style={styles.logCard}>
                <View style={styles.leftSection}>
                  <View style={styles.row}>
                    <Ionicons name="person-circle" size={40} color="black" style={styles.avatar} />
                    <View>
                      <Text style={styles.rfid}>RFID: {trip.rfid}</Text>
                      <Text style={styles.fare}>PHP {trip.fare_amount?.toFixed(2) || "N/A"}</Text>
                    </View>
                  </View>

                  <View
                    style={[styles.statusBox, trip.status === "pending" ? styles.pending : styles.completed]}
                  >
                    <Text style={styles.statusText}>
                      {trip.status === "pending" ? "Pending Tap-Out" : "Completed"}
                    </Text>
                  </View>
                </View>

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
                          trip.status === "pending" ? { color: "black" } : { color: "black" },
                        ]}
                      >
                        {trip.status === "pending"
                          ? "N/A"
                          : formatTime(trip.updated_at)}
                      </Text>
                      <Text style={styles.terminal} numberOfLines={1} ellipsizeMode="tail">
                        {trip.status === "pending"
                          ? "N/A"
                          : trip.end_name}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            ))
          )}
        </View>

        {/* Summary Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Summary</Text>
            <TouchableOpacity onPress={handleSummary}>
              <Text style={styles.seeAll}>SEE ALL</Text>
            </TouchableOpacity>
          </View>

          {Object.keys(dailyFares).length === 0 ? (
            <Text style={{ textAlign: "center", color: "#5C2928", marginTop: 20 }}>
              No completed fares yet.
            </Text>
          ) : (
            Object.entries(dailyFares).map(([date, data]) => (
              <View key={date} style={styles.summaryCard}>
                <Text style={styles.summaryLabel}>Date: {date}</Text>
                <Text style={styles.summaryValue}>Fare Calculated</Text>
                <Text style={styles.summaryFare}>PHP {data.totalFare.toFixed(2)}</Text>
              </View>
            ))
          )}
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
  section: { marginTop: 0, marginBottom: 20 },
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
  rightSection: { flex: 1, paddingLeft: 12, borderLeftWidth: 1, borderLeftColor: "#eee" },
  row: { flexDirection: "row", alignItems: "center" },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rfid: { fontWeight: "bold", fontSize: 13 },
  fare: { fontSize: 13, color: "#444" },
  statusBox: { marginTop: 14, paddingVertical: 6, borderRadius: 6, alignItems: "center", width: "100%" },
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
  summaryRow: { flexDirection: "row", gap: 10 },
  summaryCard: { flex: 1, backgroundColor: "#fff", borderRadius: 10, padding: 12, elevation: 3, marginBottom: 12 },
  summaryLabel: { fontSize: 12, fontWeight: "bold", color: "#000", marginBottom: 20 },
  summaryValue: { fontSize: 14, fontWeight: "bold", marginVertical: 4 },
  summaryFare: { fontSize: 18, fontWeight: "bold", color: "#000" },
  avatar: { marginRight: 6 },
  block: { marginBottom: 6 },
});
