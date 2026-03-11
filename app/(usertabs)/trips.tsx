import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  RefreshControl,
  Animated,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@/supabase/supabaseClient";
import AsyncStorage from "@react-native-async-storage/async-storage";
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
  passenger_count: number;
  start_name?: string;
  end_name?: string;
}

export default function TripHistoryScreen() {
  const insets = useSafeAreaInsets();
  const [tripsByDate, setTripsByDate] = useState<Record<string, Trip[]>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const LANDMARK_CACHE_KEY = "commuter:landmarksCache";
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

  useEffect(() => {
    (async () => {
      const stored = await AsyncStorage.getItem(LANDMARK_CACHE_KEY);
      if (stored) {
        try {
          landmarkCacheRef.current = new Map(Object.entries(JSON.parse(stored)));
          console.log("✅ Loaded landmark cache");
        } catch { }
      }
    })();
  }, []);

  /** Reverse geocode (cached) */
  const getLandmarkName = useCallback(async (lat: number, lng: number): Promise<string> => {
    if (!locationIqLoggedRef.current) {
      console.log("LocationIQ key present:", Boolean(LOCATIONIQ_KEY), "source:", LOCATIONIQ_SOURCE);
      locationIqLoggedRef.current = true;
    }

    const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    const cached = landmarkCacheRef.current.get(key);
    if (cached && cached !== "Unknown") return cached;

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

      if (finalName !== "Unknown") {
        landmarkCacheRef.current.set(key, finalName);
        void AsyncStorage.setItem(
          LANDMARK_CACHE_KEY,
          JSON.stringify(Object.fromEntries(landmarkCacheRef.current))
        );
      }
      return finalName;
    } catch {
      return "Unknown";
    }
  }, []);

  /** Fetch commuter's trips + landmarks */
  const fetchTrips = useCallback(
    async (showSpinner = false) => {
      if (showSpinner) setLoading(true);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        if (showSpinner) setLoading(false);
        return;
      }

      const { data: tripData, error } = await supabase
        .from("trips")
        .select("*")
        .eq("commuter_id", user.id)
        .order("created_at", { ascending: false });

      if (error || !tripData) {
        if (showSpinner) setLoading(false);
        return setTripsByDate({});
      }

      // ✅ Wait for all landmarks to resolve
      const resolvedTrips = await Promise.all(
        tripData.map(async (t) => {
          const startLat = Number(t.start_lat);
          const startLng = Number(t.start_lng);
          const endLat = Number(t.end_lat);
          const endLng = Number(t.end_lng);
          const hasStart = Number.isFinite(startLat) && Number.isFinite(startLng);
          const hasEnd = Number.isFinite(endLat) && Number.isFinite(endLng);

          const start_name = hasStart
            ? await getLandmarkName(startLat, startLng)
            : "No Data";
          const end_name =
            t.status !== "pending" && hasEnd
              ? await getLandmarkName(endLat, endLng)
              : t.status === "pending"
                ? "Pending"
                : "N/A";
          return { ...t, start_name, end_name };
        })
      );

      const grouped: Record<string, Trip[]> = {};
      resolvedTrips.forEach((trip) => {
        const dateKey = new Date(trip.created_at).toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        });
        if (!grouped[dateKey]) grouped[dateKey] = [];
        grouped[dateKey].push(trip);
      });

      setTripsByDate(grouped);

      // ✅ Hide spinner only if it was shown
      if (showSpinner) setLoading(false);
    },
    [getLandmarkName]
  );

  /** Realtime updates */
  useEffect(() => {
    let channel: any;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    (async () => {
      // ✅ show loading only once (first load)
      await fetchTrips(true);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // ✅ Listen for trip changes (silent update)
      channel = supabase
        .channel("realtime-commuter-trips")
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "trips",
            filter: `commuter_id=eq.${user.id}`,
          },
          () => {
            if (debounceTimer) clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
              console.log("📡 Realtime trip update (silent refresh)");
              fetchTrips(false); // no spinner
            }, 1000);
          }
        )
        .subscribe();
    })();

    return () => {
      if (channel) supabase.removeChannel(channel);
      if (debounceTimer) clearTimeout(debounceTimer);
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

  /* Animated landmark text */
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
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Trip History</Text>
        </View>
        <Ionicons name="map" style={styles.titleIcon} />
      </View>

      {loading && Object.keys(tripsByDate).length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#5C2928" />
          <Text style={{ color: "#5C2928", marginTop: 8 }}>
            Loading trips please wait...
          </Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scrollArea}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#5C2928" />}
          contentContainerStyle={[styles.scrollContainer, { paddingBottom: insets.bottom + (insets.bottom > 0 ? 80 : 120) }]}
        >
          {Object.keys(tripsByDate).length === 0 ? (
            // Empty State (No Top-Up)
            <View style={styles.emptyContainer}>
              <Ionicons name="cash-outline" size={70} color="#5C2928" />
              <Text style={styles.emptyTitle}>No Trips Made Yet</Text>
              <Text style={styles.emptyText}>
                Your top-up transactions will appear here once you’ve added funds.
              </Text>
            </View>
          ) : (
            Object.entries(tripsByDate).map(([date, dayTrips]) => (
              <View key={date} style={{ marginBottom: 18 }}>
                <Text style={styles.dateHeader}>{date}</Text>
                {dayTrips.map((trip, index) => (
                  <View key={trip.trip_id || index} style={styles.logCard}>
                    <View style={styles.row}>
                      <Ionicons name="location" style={styles.locationIcon} />
                      <AnimatedLandmark
                        text={`${trip.start_name || "Unknown"} - ${trip.status === "completed" ? trip.end_name || "Unknown" : "Pending"
                          }`}
                      />
                    </View>

                    <View style={styles.rowBetween}>
                      <Text style={styles.distance}>
                        Trip {trip.status === "completed" ? "Complete" : "In Progress"} (
                        {trip.total_distance_km?.toFixed(2) ?? "0.00"} km)
                      </Text>
                      <Text style={styles.fareText}>- ₱ {trip.fare_amount?.toFixed(2) || "0.00"}</Text>
                    </View>

                    <View style={styles.rowBetween}>
                      <Text style={styles.timeText}>
                        Tap-In: {formatTime(trip.created_at)}{" "}
                        {trip.status === "completed" && ` | Tap-Out: ${formatTime(trip.updated_at)}`}
                      </Text>
                      <Text
                        style={[
                          styles.statusText,
                          trip.status === "completed" ? styles.completedText : styles.pendingText,
                        ]}
                      >
                        {trip.status === "completed" ? "Completed" : "Pending Tap-Out"}
                      </Text>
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
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  scrollArea: { flex: 1 },
  scrollContainer: { paddingHorizontal: 16 },
  dateHeader: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#5C2928",
    marginBottom: 8,
    marginLeft: 4,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 200,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#5C2928",
    marginTop: 12,
  },
  emptyText: {
    fontSize: 14,
    textAlign: "center",
    color: "#555",
    marginTop: 6,
    lineHeight: 20,
  },
  logCard: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    elevation: 3,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  tripRoute: { fontWeight: "bold", color: "#000", flexShrink: 1, fontSize: 14 },
  locationIcon: { color: "#5C2928", fontSize: 18, marginRight: 6 },
  distance: { fontSize: 13, color: "#333" },
  fareText: { fontWeight: "bold", color: "red", fontSize: 18, marginBottom: 5 },
  timeText: { fontSize: 12, color: "#666", marginTop: 5 },
  statusText: { paddingVertical: 3, paddingHorizontal: 6, borderRadius: 6, color: "#fff", fontWeight: "bold", fontSize: 12 },
  completedText: { backgroundColor: "green" },
  pendingText: { backgroundColor: "red" },
});
