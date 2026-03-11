import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  SectionList,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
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
  const [trips, setTrips] = useState<TripWithRFID[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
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
  }, [LOCATIONIQ_KEY]);

  /** Fetch driver's trips + RFID + landmarks */
  const CACHE_KEY = "driver:tripLogs";
  const LANDMARK_CACHE_KEY = "commuter:landmarksCache";
  const PAGE_SIZE = 10;

  const groupTrips = (items: TripWithRFID[]) => {
    const grouped: Record<string, TripWithRFID[]> = {};
    for (const trip of items) {
      const dateKey = new Date(trip.created_at).toLocaleDateString("en-US", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
      if (!grouped[dateKey]) grouped[dateKey] = [];
      grouped[dateKey].push(trip);
    }
    return grouped;
  };

  const fetchTrips = useCallback(async (pageToLoad = 0, append = false) => {
    try {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: tripData, error } = await supabase
        .from("trips")
        .select("*")
        .eq("driver_id", user.id)
        .order("created_at", { ascending: false })
        .range(pageToLoad * PAGE_SIZE, pageToLoad * PAGE_SIZE + PAGE_SIZE - 1);

      if (error || !tripData) return;

      const commuterIds = [...new Set(tripData.map((t) => t.commuter_id))];
      const { data: commuterData } = await supabase
        .from("rfid_cards")
        .select("commuter_id, rfid_tag")
        .in("commuter_id", commuterIds);

      const enriched = await Promise.all(
        tripData.map(async (trip) => {
          const commuter = commuterData?.find((c) => c.commuter_id === trip.commuter_id);
          const startLat = Number(trip.start_lat);
          const startLng = Number(trip.start_lng);
          const endLat = Number(trip.end_lat);
          const endLng = Number(trip.end_lng);
          const hasStart = Number.isFinite(startLat) && Number.isFinite(startLng);
          const hasEnd = Number.isFinite(endLat) && Number.isFinite(endLng);

          const start_name = hasStart ? await getLandmarkName(startLat, startLng) : "No Data";
          const end_name = hasEnd ? await getLandmarkName(endLat, endLng) : "N/A";

          return {
            ...trip,
            rfid: commuter?.rfid_tag || "Unknown",
            start_name,
            end_name,
          };
        })
      );

      setTrips((prev) => {
        const merged = append ? [...prev, ...enriched] : enriched;
        const byId = new Map<string, TripWithRFID>();
        merged.forEach((t) => byId.set(t.trip_id, t));
        const mergedUnique = Array.from(byId.values());

        setTripsByDate(groupTrips(mergedUnique));
        void AsyncStorage.setItem(CACHE_KEY, JSON.stringify(mergedUnique));
        return mergedUnique;
      });
      setHasMore(tripData.length === PAGE_SIZE);
    } catch (err) {
      console.error("Fetch trips failed:", err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [PAGE_SIZE, getLandmarkName]);

  /** Realtime updates */
  useEffect(() => {
    let channel: any = null;

    (async () => {
      const storedLandmarks = await AsyncStorage.getItem(LANDMARK_CACHE_KEY);
      if (storedLandmarks) {
        try {
          landmarkCacheRef.current = new Map(Object.entries(JSON.parse(storedLandmarks)));
        } catch {}
      }

      // 🧠 1. Load cache immediately (instant UI)
      const cached = await AsyncStorage.getItem(CACHE_KEY);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          const cachedTrips = Array.isArray(parsed)
            ? parsed
            : Object.values(parsed).flat();
          setTrips(cachedTrips);
          setTripsByDate(groupTrips(cachedTrips));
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
        await fetchTrips(0, false);
      }
    })();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [fetchTrips]);

  /** Manual refresh */
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setPage(0);
    setHasMore(true);
    await fetchTrips(0, false);
    setRefreshing(false);
  }, [fetchTrips]);

  const onLoadMore = useCallback(async () => {
    if (loading || loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setPage(nextPage);
    await fetchTrips(nextPage, true);
  }, [fetchTrips, hasMore, loading, loadingMore, page]);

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
        <SectionList
          style={styles.scrollArea}
          showsVerticalScrollIndicator={false}
          sections={Object.entries(tripsByDate).map(([title, data]) => ({ title, data }))}
          keyExtractor={(item, index) => `${item.trip_id}-${index}`}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#5C2928" />
          }
          contentContainerStyle={[
            styles.scrollContainer,
            { paddingBottom: insets.bottom + (insets.bottom > 0 ? 80 : 120) },
          ]}
          onEndReached={onLoadMore}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={
            <Text style={{ textAlign: "center", marginTop: 40, color: "#777" }}>
              No trips found.
            </Text>
          }
          ListFooterComponent={
            <View style={{ paddingVertical: 16, alignItems: "center" }}>
              {loadingMore ? (
                <Text style={{ color: "#5C2928" }}>Loading more trips...</Text>
              ) : hasMore ? (
                <TouchableOpacity onPress={onLoadMore}>
                  <Text style={{ color: "#5C2928", fontWeight: "bold" }}>
                    Load more trips
                  </Text>
                </TouchableOpacity>
              ) : (
                <Text style={{ color: "#777" }}>No more trips</Text>
              )}
            </View>
          }
          renderSectionHeader={({ section: { title } }) => (
            <Text style={styles.dateHeader}>{title}</Text>
          )}
          renderItem={({ item: trip }) => (
            <View style={styles.logCard}>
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
          )}
        />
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
