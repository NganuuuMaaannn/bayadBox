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
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@/supabase/supabaseClient";
import Constants from "expo-constants";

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
  const landmarkCacheRef = useRef<Map<string, string>>(new Map());
  const LOCATIONIQ_KEY =
    process.env.EXPO_PUBLIC_LOCATIONIQ_KEY ??
    Constants.expoConfig?.extra?.locationiqKey ??
    (Constants as any).manifest?.extra?.locationiqKey;
  const LOCATIONIQ_SOURCE = process.env.EXPO_PUBLIC_LOCATIONIQ_KEY
    ? "env"
    : Constants.expoConfig?.extra?.locationiqKey || (Constants as any).manifest?.extra?.locationiqKey
    ? "app.json"
    : "none";
  const locationIqLoggedRef = useRef(false);

  const CACHE_KEY = "commuter:homeCache";
  const LANDMARK_CACHE_KEY = "commuter:landmarksCache";

  /** Reverse geocode */
  const getLandmarkName = async (lat: number, lng: number): Promise<string> => {
    if (!locationIqLoggedRef.current) {
      console.log("LocationIQ key present:", Boolean(LOCATIONIQ_KEY), "source:", LOCATIONIQ_SOURCE);
      locationIqLoggedRef.current = true;
    }

    const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    const cached = landmarkCacheRef.current.get(key);
    if (cached) return cached;

    try {
      const fetchReverse = async (url: string, isLocationIq: boolean) => {
        let res = await fetch(url, {
          headers: { "User-Agent": "BayadBox/1.0", "Accept-Language": "en" },
        });
        if (res.status === 429) {
          await new Promise((r) => setTimeout(r, 1000));
          res = await fetch(url, {
            headers: { "User-Agent": "BayadBox/1.0", "Accept-Language": "en" },
          });
        }
        if (!res.ok) {
          const text = await res.text().catch(() => "");
          throw new Error(`Reverse geocode failed (${res.status}) ${text}`);
        }
        const json = await res.json();
        if (isLocationIq && json?.error) {
          throw new Error(`LocationIQ error: ${json.error}`);
        }
        return json;
      };

      let data: any;
      if (LOCATIONIQ_KEY) {
        try {
          const locationIqUrl = `https://us1.locationiq.com/v1/reverse?key=${LOCATIONIQ_KEY}&lat=${lat}&lon=${lng}&format=json&addressdetails=1`;
          data = await fetchReverse(locationIqUrl, true);
        } catch (err) {
          console.warn("LocationIQ failed, falling back to Nominatim:", err);
          const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=jsonv2&addressdetails=1&zoom=18`;
          data = await fetchReverse(nominatimUrl, false);
        }
      } else {
        const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=jsonv2&addressdetails=1&zoom=18`;
        data = await fetchReverse(nominatimUrl, false);
      }

      const address = data.address ?? {};
      const name =
        data.name ??
        address.attraction ??
        address.landmark ??
        address.amenity ??
        address.building ??
        address.tourism ??
        address.shop ??
        address.road ??
        address.neighbourhood ??
        address.suburb ??
        address.village ??
        address.town ??
        address.city ??
        address.state ??
        data.display_name?.split(",")[0];
      const fallbackParts = [
        address.road,
        address.suburb ?? address.neighbourhood,
        address.city ?? address.town ?? address.village,
        address.state,
      ].filter(Boolean);
      const finalName = name || (fallbackParts.length ? fallbackParts.join(", ") : "Nearby location");

      landmarkCacheRef.current.set(key, finalName);
      void AsyncStorage.setItem(
        LANDMARK_CACHE_KEY,
        JSON.stringify(Object.fromEntries(landmarkCacheRef.current))
      );
      return finalName;
    } catch {
      return "Unknown";
    }
  };

  /** Load balance + top-ups */
  const loadTopUps = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      console.log("⚠️ No Supabase user yet — using cached balance/topups");
      return;
    }

    const { data: commuter } = await supabase
      .from("rfid_cards")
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

  /** Load 5 most recent trips */
  const loadTrips = async (showSpinner = true) => {
    if (showSpinner) setLoadingTrips(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      if (showSpinner) setLoadingTrips(false);
      return;
    }

    const { data: trips, error } = await supabase
      .from("trips")
      .select("*")
      .eq("commuter_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5);

    if (error || !trips) {
      setTripsByDate({});
      if (showSpinner) setLoadingTrips(false);
      return;
    }

    // 🧠 Pre-resolve landmarks before updating state
    const resolved = await Promise.all(
      trips.map(async (t) => {
        const startLat = Number(t.start_lat);
        const startLng = Number(t.start_lng);
        const endLat = Number(t.end_lat);
        const endLng = Number(t.end_lng);
        const hasStart = Number.isFinite(startLat) && Number.isFinite(startLng);
        const hasEnd = Number.isFinite(endLat) && Number.isFinite(endLng);

        const start_name = hasStart ? await getLandmarkName(startLat, startLng) : "No Data";
        const end_name =
          t.status !== "pending" && hasEnd
            ? await getLandmarkName(endLat, endLng)
            : t.status === "pending"
            ? "Pending"
            : "N/A";
        return { ...t, start_name, end_name };
      })
    );

    // Group by date
    const grouped: Record<string, Trip[]> = {};
    resolved.forEach((trip) => {
      const dateKey = new Date(trip.created_at).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
      if (!grouped[dateKey]) grouped[dateKey] = [];
      grouped[dateKey].push(trip);
    });

    setTripsByDate(grouped);
    if (showSpinner) setLoadingTrips(false);
  };

  /** Manual refresh */
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadTopUps(), loadTrips()]);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    (async () => {
      const stored = await AsyncStorage.getItem(LANDMARK_CACHE_KEY);
      if (stored) {
        try {
          landmarkCacheRef.current = new Map(Object.entries(JSON.parse(stored)));
          console.log("✅ Loaded landmark cache");
        } catch {}
      }
    })();
  }, []);

  useEffect(() => {
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const setup = async () => {
      const cached = await AsyncStorage.getItem(CACHE_KEY);
      if (cached) {
        try {
          const { balance, topUpHistory, tripsByDate } = JSON.parse(cached);
          setBalance(balance);
          setTopUpHistory(topUpHistory);
          setTripsByDate(tripsByDate);
          setLoadingTrips(false);
          console.log("✅ Loaded cached home data instantly");
        } catch {
          console.log("⚠️ Cache read failed");
        }
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.log("⚠️ No user yet — retrying setup in 1.5s...");
        retryTimer = setTimeout(setup, 1500);
        return;
      }

      await Promise.all([loadTopUps(), loadTrips(true)]);
      await AsyncStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ balance, topUpHistory, tripsByDate })
      );
      console.log("✅ Initial data loaded successfully.");
    };

    setup();
    return () => {
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      console.log("Screen focused — refreshing home data silently...");
      loadTopUps();
    }, [])
  );

  const formatTime = (timestamp: string) => {
    const d = new Date(timestamp);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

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
        {/* Top-Up History */}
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

        {/* Trip History */}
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
  historyRow: { marginBottom: 12 },
  historyBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 0.3,
    borderColor: "#ddd",
    paddingBottom: 10,
  },
  historyDate: { fontSize: 12, color: "#555", marginBottom: 2 },
  historyDesc: { fontSize: 16, fontWeight: "bold", flex: 1 },
  topupHistoryAmount: { fontWeight: "bold", fontSize: 16, color: "#008000" },
});

