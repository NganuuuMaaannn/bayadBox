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
  Modal,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@/supabase/supabaseClient";
import { AppState } from "react-native";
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
  const processedTrips = useRef(new Set<string>());
  const [iotStatus, setIotStatus] = useState<"unknown" | "online" | "offline">("unknown");
  const [showIotModal, setShowIotModal] = useState(false);
  const CACHE_KEY = "driver:homeCache";
  const LANDMARK_CACHE_KEY = "commuter:landmarksCache";

  useEffect(() => {
    let channel: any;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const subscribeToDeviceStatus = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.log("No user yet — retrying IoT subscription in 1.5s...");
        retryTimer = setTimeout(subscribeToDeviceStatus, 1500);
        return;
      }

      console.log("✅ User found — subscribing to IoT device status");

      const { data: deviceStatus } = await supabase
        .from("device_status")
        .select("status")
        .eq("driver_id", user.id)
        .maybeSingle();

      if (deviceStatus) {
        setIotStatus(deviceStatus.status);
        setShowIotModal(deviceStatus.status === "offline");
      } else {
        setIotStatus("offline");
      }

      channel = supabase
        .channel("device-status-realtime")
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "device_status",
            filter: `driver_id=eq.${user.id}`,
          },
          (payload) => {
            const newStatus = payload.new.status;
            setIotStatus(newStatus);
            setShowIotModal(newStatus === "offline");
          }
        )
        .subscribe();
    };

    subscribeToDeviceStatus();

    return () => {
      if (channel) supabase.removeChannel(channel);
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, []);

  // 🔄 Realtime subscription for capacity updates
  useEffect(() => {
    let capacityChannel: any;

    const subscribeToCapacity = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      capacityChannel = supabase
        .channel("driver-capacity-realtime")
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "drivers",
            filter: `driver_id=eq.${user.id}`,
          },
          (payload) => {
            const updated = payload.new;
            setUserData((prev: any) => ({
              ...prev,
              capacity_current: updated.capacity_current,
              capacity_max: updated.capacity_max,
            }));
          }
        )
        .subscribe();
    };

    subscribeToCapacity();

    return () => {
      if (capacityChannel) supabase.removeChannel(capacityChannel);
    };
  }, []);

  useEffect(() => {
    (async () => {
      const stored = await AsyncStorage.getItem(LANDMARK_CACHE_KEY);
      if (stored) {
        try {
          landmarkCacheRef.current = new Map(Object.entries(JSON.parse(stored)));
        } catch {}
      }
    })();
  }, []);

    /** Reverse geocode with caching */
  const getLandmarkName = async (lat: number, lng: number): Promise<string> => {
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
  };

  /** Fetch driver profile */
  const fetchDriver = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.log("⚠️ No active session found — skipping driver fetch");
        return userData; // prevent wiping cache
      }

      const { data, error } = await supabase
        .from("drivers")
        .select("*")
        .eq("driver_id", user.id)
        .single();

      if (error) throw error;
      setUserData(data);
      return data;
    } catch (err) {
      console.error("Error fetching driver:", err);
      return userData; // fallback
    }
  };

  const [dailyFares, setDailyFares] = useState<Record<string, { totalFare: number; commuters: string[] }>>({});

  const fetchTrips = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      // 🧠 If no Supabase session yet, skip clearing state
      if (!user) {
        console.log("⚠️ No Supabase session found — using cached trips");
        return trips; // keep previous or cached data
      }

      // 🔹 Fetch from Supabase
      const { data: tripData, error } = await supabase
        .from("trips")
        .select("*")
        .eq("driver_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (error || !tripData) {
        console.log("⚠️ No trips found or query error");
        return trips;
      }

      // 🔹 Fetch commuter RFID data
      const commuterIds = [...new Set(tripData.map((t) => t.commuter_id))];
      const { data: rfidData } = await supabase
        .from("rfid_cards")
        .select("commuter_id, rfid_tag")
        .in("commuter_id", commuterIds);

      // 🔹 Initial trip mapping
      const initialTrips = tripData.slice(0, 3).map((trip) => {
        const card = rfidData?.find((c) => c.commuter_id === trip.commuter_id);
        return {
          ...trip,
          rfid: card?.rfid_tag || "Unknown",
          start_name: "Loading...",
          end_name: trip.status === "pending" ? "Pending" : "Loading...",
        };
      });

      setTrips(initialTrips);

      // 🔹 Add landmark names
      const withLandmarks = await Promise.all(
        initialTrips.map(async (trip) => {
          const startLat = Number(trip.start_lat);
          const startLng = Number(trip.start_lng);
          const endLat = Number(trip.end_lat);
          const endLng = Number(trip.end_lng);
          const hasStart = Number.isFinite(startLat) && Number.isFinite(startLng);
          const hasEnd = Number.isFinite(endLat) && Number.isFinite(endLng);

          const startName = hasStart ? await getLandmarkName(startLat, startLng) : "No Data";
          const endName =
            trip.status === "pending" || !hasEnd
              ? "N/A"
              : await getLandmarkName(endLat, endLng);
          return { ...trip, start_name: startName, end_name: endName };
        })
      );

      setTrips(withLandmarks);

      // 🔹 Group fares by date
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

      const sortedDates = Object.keys(grouped)
        .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())
        .slice(0, 3);

      const limitedFares: Record<string, { totalFare: number; commuters: string[] }> = {};
      sortedDates.forEach((d) => (limitedFares[d] = grouped[d]));

      setDailyFares(limitedFares);

      const todayKey = new Date().toLocaleDateString();
      setTodayFare(grouped[todayKey]?.totalFare || 0);

      // ✅ Return the fetched data
      return withLandmarks;
    } catch (err) {
      console.error("Error fetching trips:", err);
      return trips; // fallback to last state
    }
  };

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

      channel = supabase
        .channel("driver-trips-realtime")
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "trips", filter: `driver_id=eq.${user.id}` },
          async (payload) => {
            const newTrip = payload.new as Trip;
            const { data: commuter } = await supabase
              .from("commuters")
              .select("rfid")
              .eq("commuter_id", newTrip.commuter_id)
              .maybeSingle();

            const startName =
              Number.isFinite(Number(newTrip.start_lat)) &&
              Number.isFinite(Number(newTrip.start_lng))
                ? await getLandmarkName(Number(newTrip.start_lat), Number(newTrip.start_lng))
                : "No Data";

            setTrips((prev) => [
              {
                ...newTrip,
                rfid: commuter?.rfid || "Unknown",
                start_name: startName,
                end_name: "Pending",
              },
              ...prev,
            ]);
          }
        )
        .subscribe();
    };

    const setup = async () => {
      setLoading(true);

      // Step 1: Load cache
      const cached = await AsyncStorage.getItem(CACHE_KEY);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          setUserData(parsed.cachedDriver || null);
          setTrips(parsed.cachedTrips || []);
          setDailyFares(parsed.cachedDailyFares || {});
          setTodayFare(parsed.cachedTodayFare || 0);
          console.log("✅ Loaded cached data");
        } catch (e) {
          console.warn("⚠️ Invalid cache format:", e);
        }
      }

      // Step 2: Wait for Supabase session to restore
      await new Promise((resolve) => setTimeout(resolve, 1500));

      // Step 3: Try fetching new data (safe fallback)
      await Promise.all([fetchDriver(), fetchTrips()]);

      // Step 4: Save back to cache
      await AsyncStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          cachedDriver: userData,
          cachedTrips: trips,
          cachedDailyFares: dailyFares,
          cachedTodayFare: todayFare,
        })
      );

      await initRealtime();
      setLoading(false);
    };

    setup();

    appStateSubscription = AppState.addEventListener("change", async (state) => {
      if (state === "active") {
        await initRealtime();
      }
    });

    return () => {
      isMounted = false;
      if (channel) supabase.removeChannel(channel);
      appStateSubscription?.remove();
    };
  }, []);

  const formatTime = (timestamp: string) => {
    if (!timestamp) return "N/A";
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const handleTapInTapOut = () => router.replace("/(drivertabs)/drivertapintapout");
  const handleSummary = () => router.replace("/(drivertabs)/driversummary");

  const getCapacityColor = (current: number, max: number) => {
    if (!max || max === 0) return "rgba(0,255,0,0.3)";
    const ratio = current / max;

    if (current === 0) return "rgba(0,255,0,0.3)"; // Green when empty
    if (ratio >= 1) return "rgba(255,0,0,0.3)"; // Red when full
    if (ratio >= 0.5) return "rgba(255,255,0,0.3)"; // Yellow when half
    return "rgba(0,255,0,0.3)"; // Default green for below half
  };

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
          {iotStatus === "unknown" ? (
            <>
              <ActivityIndicator size="small" color="yellow" />
              <Text style={[styles.onlineText, { color: "yellow", marginLeft: 4 }]}>
                Connecting…
              </Text>
            </>
          ) : (
            <>
              <View style={styles.IoTstatus}>
                <Entypo
                  name="dot-single"
                  style={[
                    styles.titleIcon,
                    { color: iotStatus === "online" ? "limegreen" : "red" },
                  ]}
                />
                <Text
                  style={[
                    styles.onlineText,
                    { color: iotStatus === "online" ? "limegreen" : "red" },
                  ]}
                >
                  {iotStatus === "online" ? "IoT Online" : "IoT Offline"}
                </Text>
              </View>
            </>
          )}
          {userData && (
            <View
              style={[
                styles.capacityContainer,
                { backgroundColor: getCapacityColor(userData.capacity_current, userData.capacity_max) },
              ]}
            >
              <Text style={styles.capacityText}>
                Passenger:{" "}
                <Text style={styles.capacityNumbers}>
                  {userData.capacity_current ?? 0}/{userData.capacity_max ?? 0}
                </Text>
              </Text>
            </View>
          )}
        </View>
      </View>

      <ScrollView
        style={styles.scrollArea}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContainer, { paddingBottom: insets.bottom + (insets.bottom > 0 ? 80 : 120) }
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#5C2928"
            colors={["#5C2928"]}
          />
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

        <Modal visible={showIotModal} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Ionicons name="cloud-offline" size={48} color="red" />
              <Text style={styles.modalTitle}>IoT Device Offline</Text>
              <Text style={styles.modalText}>
                Your BayadBox IoT device currently has no internet connection.
                Please check the network or mobile data.
              </Text>
              <TouchableOpacity
                onPress={() => setShowIotModal(false)}
                style={styles.modalButton}
              >
                <Text style={styles.modalButtonText}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </ScrollView>
    </SafeAreaView>
  );
}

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
  statusContainer: { flexDirection: "column", alignItems: "center" },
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

  // Modal
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  modalContent: {
    backgroundColor: "white",
    padding: 24,
    borderRadius: 12,
    alignItems: "center",
    width: "80%",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 10,
    color: "#000",
  },
  modalText: {
    textAlign: "center",
    marginVertical: 10,
    color: "#555",
  },
  modalButton: {
    backgroundColor: "#5C2928",
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 10,
  },
  modalButtonText: {
    color: "white",
    fontWeight: "bold",
  },
  capacityContainer: {
    marginTop: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  capacityText: {
    color: "white",
    fontSize: 12,
    fontWeight: "500",
  },
  capacityNumbers: {
    color: "#fff",
    fontWeight: "bold",
  },
  IoTstatus: {
    flexDirection: "row",
    alignItems: "center"
  },
});

