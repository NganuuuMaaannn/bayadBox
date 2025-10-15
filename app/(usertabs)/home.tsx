import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  RefreshControl,
  ActivityIndicator,
  Animated,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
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
  total_distance_km: number | null;
  fare_amount: number | null;
  status: string;
  created_at: string;
  updated_at: string;
  start_name?: string;
  end_name?: string;
}

type TopupItem = {
  id: string;
  date: string;
  description: string;
  amount: string;
};

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [topUpHistory, setTopUpHistory] = useState<TopupItem[]>([]);
  const [tripsByDate, setTripsByDate] = useState<Record<string, Trip[]>>({});
  const [balance, setBalance] = useState<number>(0);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingTrips, setLoadingTrips] = useState(true);
  const landmarkCache = useRef(new Map<string, string>()).current;

  /** 🌍 Reverse geocode */
  const getLandmarkName = async (lat: number, lng: number) => {
    const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    if (landmarkCache.has(key)) return landmarkCache.get(key)!;
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
        { headers: { "User-Agent": "BayadBox/1.0", "Accept-Language": "en" } }
      );
      if (!res.ok) return `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
      const data = await res.json();
      const name =
        data.address?.suburb ||
        data.address?.village ||
        data.address?.town ||
        data.address?.road ||
        data.display_name?.split(",")[0] ||
        `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
      landmarkCache.set(key, name);
      return name;
    } catch {
      return `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
    }
  };

  /** 💰 Load balance + top-ups */
  const loadTopUps = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data: commuter } = await supabase
      .from("commuters")
      .select("balance")
      .eq("commuter_id", user.id)
      .single();
    if (commuter) setBalance(commuter.balance);

    const { data } = await supabase
      .from("topup_transactions")
      .select("topup_id, created_at, method, amount")
      .eq("commuter_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5);

    if (data)
      setTopUpHistory(
        data.map((t) => ({
          id: t.topup_id,
          date: new Date(t.created_at).toLocaleDateString(),
          description: t.method,
          amount: `₱ ${Number(t.amount).toFixed(2)}`,
        }))
      );
  };

  /** 🚖 Load 5 most recent trips */
  const loadTrips = async () => {
    try {
      setLoadingTrips(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: tripData, error } = await supabase
        .from("trips")
        .select("*")
        .eq("commuter_id", user.id)
        .order("created_at", { ascending: false })
        .limit(5);

      if (error || !tripData) {
        setTripsByDate({});
        return;
      }

      const groupByDate = (trips: Trip[]) => {
        const grouped: Record<string, Trip[]> = {};
        for (const trip of trips) {
          const dateKey = new Date(trip.created_at).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
          });
          if (!grouped[dateKey]) grouped[dateKey] = [];
          grouped[dateKey].push(trip);
        }
        return grouped;
      };

      const tripsCopy = tripData.map((t) => ({ ...t }));
      setTripsByDate(groupByDate(tripsCopy));

      tripsCopy.forEach(async (trip, index) => {
        let changed = false;
        if (trip.start_lat && trip.start_lng && !trip.start_name) {
          trip.start_name = await getLandmarkName(trip.start_lat, trip.start_lng);
          changed = true;
        }
        if (trip.end_lat && trip.end_lng && trip.status !== "pending" && !trip.end_name) {
          trip.end_name = await getLandmarkName(trip.end_lat, trip.end_lng);
          changed = true;
        }
        if (changed) {
          tripsCopy[index] = { ...trip };
          setTripsByDate(groupByDate(tripsCopy));
        }
      });
    } finally {
      setLoadingTrips(false);
    }
  };

  /** 🧾 Manual refresh */
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadTopUps(), loadTrips()]);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    Promise.all([loadTopUps(), loadTrips()]);
  }, []);

  useFocusEffect(
    useCallback(() => {
      Promise.all([loadTopUps(), loadTrips()]);
    }, [])
  );

  const formatTime = (timestamp: string) => {
    const d = new Date(timestamp);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  /** ✨ Animated text for landmark */
  const AnimatedLandmark = ({ text }: { text: string }) => {
    const fadeAnim = useRef(new Animated.Value(0)).current;
    useEffect(() => {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start();
    }, [text]);
    return <Animated.Text style={[styles.tripRoute, { opacity: fadeAnim }]}>{text}</Animated.Text>;
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* 💳 Balance Card */}
      <View style={styles.balanceCard}>
        <View>
          <Text style={styles.balanceLabel}>RFID BALANCE</Text>
          <Text style={styles.balanceAmount}>₱ {balance.toFixed(2)}</Text>
        </View>
        <TouchableOpacity
          style={styles.topUpButton}
          onPress={() => router.push("/users/topupscreen")}
        >
          <Ionicons name="add" size={20} color="#5C2928" />
          <Text style={styles.topUpText}>Top Up</Text>
        </TouchableOpacity>
      </View>

      {/* 🧾 Scroll Content */}
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[
          styles.scrollContainer,
          { paddingBottom: insets.bottom + (insets.bottom > 0 ? 80 : 120) },
        ]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#5C2928" />
        }
      >
        {/* 🔹 Top-Up History */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.topUpTitle}>TOP-UP HISTORY</Text>
            <TouchableOpacity onPress={() => router.replace("/(usertabs)/topup")}>
              <Text style={styles.topUpSeeAll}>SEE ALL</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.card}>
            {topUpHistory.length > 0 ? (
              topUpHistory.map((item) => (
                <View key={item.id} style={styles.historyRow}>
                  <Text style={styles.historyDate}>{item.date}</Text>
                  <View style={styles.historyBottomRow}>
                    <Text style={styles.historyDesc}>{item.description.toUpperCase()}</Text>
                    <Text style={styles.topupHistoryAmount}>{item.amount}</Text>
                  </View>
                </View>
              ))
            ) : (
              <Text style={{ textAlign: "center", color: "#555" }}>No top-up history yet.</Text>
            )}
          </View>
        </View>

        {/* 🚖 Trip History (same as TripHistoryScreen but limited) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.tripTitle}>TRIP HISTORY</Text>
            <TouchableOpacity onPress={() => router.replace("/(usertabs)/trips")}>
              <Text style={styles.tripSeeAll}>SEE ALL</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.card}>
            {loadingTrips ? (
              <ActivityIndicator size="small" color="#5C2928" />
            ) : Object.keys(tripsByDate).length === 0 ? (
              <Text style={{ textAlign: "center", color: "#555" }}>No trip records yet.</Text>
            ) : (
              Object.entries(tripsByDate).map(([date, dayTrips]) => (
                <View key={date}>
                  {dayTrips.map((trip, index) => (
                    <View key={trip.trip_id || index} style={styles.logCard}>
                      <View style={styles.row}>
                        <Ionicons name="location" style={styles.locationIcon} />
                        <AnimatedLandmark
                          text={`${trip.start_name || "Unknown"} - ${
                            trip.status === "completed"
                              ? trip.end_name || "Unknown"
                              : "Pending"
                          }`}
                        />
                      </View>

                      <View style={styles.rowBetween}>
                        <Text style={styles.distance}>
                          Trip {trip.status === "completed" ? "Complete" : "In Progress"} (
                          {trip.total_distance_km?.toFixed(2) ?? "0.00"} km)
                        </Text>
                        <Text style={styles.fareText}>
                          - ₱ {trip.fare_amount?.toFixed(2) || "0.00"}
                        </Text>
                      </View>

                      <View style={styles.rowBetween}>
                        <Text style={styles.timeText}>
                          Tap-In: {formatTime(trip.created_at)}{" "}
                          {trip.status === "completed" &&
                            ` | Tap-Out: ${formatTime(trip.updated_at)}`}
                        </Text>
                        <Text
                          style={[
                            styles.statusText,
                            trip.status === "completed"
                              ? styles.completedText
                              : styles.pendingText,
                          ]}
                        >
                          {trip.status === "completed"
                            ? "Completed"
                            : "Pending Tap-Out"}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/* 🎨 Styles */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F2F4F8" },
  headerTitle: { fontSize: 20, fontWeight: "bold", color: "#fff" },
  subHeader: { color: "#fff", fontSize: 10, marginTop: 2 },
  balanceCard: {
    backgroundColor: "#5C2928",
    padding: 20,
    borderRadius: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    margin: 16,
  },
  balanceLabel: { color: "white", fontSize: 14 },
  balanceAmount: { color: "white", fontSize: 28, fontWeight: "bold" },
  topUpButton: {
    backgroundColor: "white",
    paddingHorizontal: 30,
    paddingVertical: 10,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
  },
  topUpText: { color: "#5C2928", fontWeight: "bold", marginLeft: 5 },
  scrollArea: { flex: 1 },
  scrollContainer: { paddingHorizontal: 16, paddingBottom: 20 },
  section: { marginTop: 0 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  topUpTitle: { fontSize: 16, fontWeight: "bold" },
  tripTitle: { fontSize: 16, fontWeight: "bold", marginTop: 20 },
  topUpSeeAll: { color: "#5C2928", fontWeight: "bold", fontSize: 16 },
  tripSeeAll: { color: "#5C2928", fontWeight: "bold", fontSize: 16, marginTop: 20 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 15,
    shadowOpacity: 0.2,
    shadowRadius: 0.3,
    elevation: 8,
  },
  // Trip styles
  dateHeader: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#5C2928",
    marginBottom: 6,
  },
  logCard: {
    backgroundColor: "#fff",
    borderRadius: 10,
    paddingVertical: 8,
    marginBottom: 10,
    borderBottomWidth: 0.3,
    borderColor: "#ddd",
  },
  row: { flexDirection: "row", alignItems: "center", marginBottom: 4 },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  tripRoute: { fontWeight: "bold", color: "#000", flexShrink: 1, fontSize: 14 },
  locationIcon: { color: "#5C2928", fontSize: 18, marginRight: 6 },
  distance: { fontSize: 13, color: "#333" },
  fareText: { fontWeight: "bold", color: "red", fontSize: 14 },
  timeText: { fontSize: 12, color: "#666", marginTop: 4 },
  statusText: {
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: 6,
    color: "#fff",
    fontWeight: "bold",
    fontSize: 12,
  },
  completedText: { backgroundColor: "green" },
  pendingText: { backgroundColor: "red" },
  // Topup
  historyRow: { marginBottom: 12},
  historyBottomRow: { flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 0.3, borderColor: "#ddd", paddingBottom: 10 },
  historyDate: { fontSize: 12, color: "#555", marginBottom: 2 },
  historyDesc: { fontSize: 16, fontWeight: "bold", flex: 1 },
  topupHistoryAmount: { fontWeight: "bold", fontSize: 16, color: "#008000" },
});
