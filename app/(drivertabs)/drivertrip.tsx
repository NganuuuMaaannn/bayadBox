import { supabase } from "@/supabase/supabaseClient";
import { Entypo, Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
import { useKeepAwake } from "expo-keep-awake";
import { useNavigation } from "@react-navigation/native";
import * as Location from "expo-location";
import { router } from "expo-router";
import { Magnetometer } from "expo-sensors";
import * as TaskManager from "expo-task-manager";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, StyleSheet, Text, TouchableOpacity, View, Modal } from "react-native";
import MapView, { Polyline, PROVIDER_GOOGLE } from "react-native-maps";
import Animated, { SlideInUp, SlideOutUp } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

// ✅ haversine distance (km)
function haversineDistance(coord1: any, coord2: any) {
  const R = 6371;
  const dLat = ((coord2.latitude - coord1.latitude) * Math.PI) / 180;
  const dLon = ((coord2.longitude - coord1.longitude) * Math.PI) / 180;
  const lat1 = (coord1.latitude * Math.PI) / 180;
  const lat2 = (coord2.latitude * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.sin(dLon / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const DRIVER_LOCATION_TASK = "driver_location_task";

TaskManager.defineTask(DRIVER_LOCATION_TASK, async ({ data, error }) => {
  if (error) {
    console.error("Background location error:", error);
    return;
  }
  if (data) {
    const { locations } = data as any;
    const loc = locations[0];
    if (loc) {
      const { latitude, longitude } = loc.coords;

      // Save progress in AsyncStorage
      const saved = await AsyncStorage.getItem("activeTrip");
      let trip = saved ? JSON.parse(saved) : { path: [], distance: 0, startTime: new Date().toISOString() };

      if (trip.path.length > 0) {
        const last = trip.path[trip.path.length - 1];
        const d = haversineDistance(last, { latitude, longitude });
        trip.distance += d;
      }

      trip.path.push({ latitude, longitude });
      await AsyncStorage.setItem("activeTrip", JSON.stringify(trip));

      // Update Supabase driver location
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from("driver_location").upsert({
          driver_id: user.id,
          lat: latitude,
          lng: longitude,
          updated_at: new Date().toISOString(),
        });
      }
    }
  }
});

export default function DriverTrip() {
  useKeepAwake();

  const [location, setLocation] = useState<any>(null);
  const [path, setPath] = useState<{ latitude: number; longitude: number }[]>([]);
  const [distance, setDistance] = useState(0);
  const [startTime, setStartTime] = useState<Date | null>(new Date());

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [heading, setHeading] = useState<number>(0);
  const [mapType, setMapType] = useState<"standard" | "hybrid">("standard");
  const [loadingLocation, setLoadingLocation] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);

  const [tripActive, setTripActive] = useState(true);
  const [tripLoaded, setTripLoaded] = useState(true);
  const [gpsActive, setGpsActive] = useState(true);

  const [iotStatus, setIotStatus] = useState<"unknown" | "online" | "offline">("unknown");
  const [showIotModal, setShowIotModal] = useState(false);
  const [capacityCurrent, setCapacityCurrent] = useState<number>(0);
  const [capacityMax, setCapacityMax] = useState<number>(0);

  const appState = useRef(AppState.currentState);
  const [notification, setNotification] = useState<{ message: string; type: "in" | "out" | null }>({
    message: "",
    type: null,
  });

  const mapRef = useRef<MapView>(null);
  const smoothHeadingRef = useRef<number | null>(null);

  const toHeading = (x: number, y: number) => {
    let angle = Math.atan2(-x, y) * (180 / Math.PI);
    if (angle < 0) angle += 360;
    return angle;
  };

  // Foreground + background tracking
  useEffect(() => {
    if (!tripActive || !gpsActive) return;

    let locSub: Location.LocationSubscription | null = null;
    let stopped = false;

    const startTracking = async () => {
      try {
        setLoadingLocation(true);

        const { status: fg } = await Location.requestForegroundPermissionsAsync();
        const { status: bg } = await Location.requestBackgroundPermissionsAsync();
        if (fg !== "granted" || bg !== "granted") {
          setErrorMsg("Please enable location access for BayadBox.");
          setLoadingLocation(false);
          return;
        }

        const current = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.BestForNavigation,
        });
        setLocation(current.coords);
        setLoadingLocation(false);

        locSub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.BestForNavigation,
            timeInterval: 1000,
            distanceInterval: 1,
          },
          async (loc) => {
            if (stopped) return;
            const newCoord = {
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
            };
            setLocation(loc.coords);

            setPath((prev) => {
              if (prev.length === 0) return [newCoord];
              const last = prev[prev.length - 1];
              const d = haversineDistance(last, newCoord);
              if (d > 0.005) {
                setDistance((prevDist) => {
                  const newDist = prevDist + d;
                  AsyncStorage.setItem(
                    "activeTrip",
                    JSON.stringify({
                      path: [...prev, newCoord],
                      distance: newDist,
                      startTime,
                    })
                  );
                  return newDist;
                });
                return [...prev, newCoord];
              }
              return prev;
            });

            const { data: { user } } = await supabase.auth.getUser();
            if (user && gpsActive) {
              await supabase.from("driver_location").upsert({
                driver_id: user.id,
                lat: loc.coords.latitude,
                lng: loc.coords.longitude,
                updated_at: new Date().toISOString(),
              });
            }
          }
        );
      } catch (err) {
        console.log("📍 Tracking error:", err);
        setErrorMsg("Unable to track location.");
        setLoadingLocation(false);
      }
    };

    startTracking();

    return () => {
      stopped = true;
      locSub?.remove();
      console.log("🧹 Foreground watcher stopped (cleanup)");
    };
  }, [tripActive, gpsActive]);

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
        setIotStatus("online"); // assume online if no record yet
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

  useEffect(() => {
    let channel: any;

    const subscribeToCapacity = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Initial fetch
      const { data: driverData } = await supabase
        .from("drivers")
        .select("capacity_current, capacity_max")
        .eq("driver_id", user.id)
        .maybeSingle();

      if (driverData) {
        setCapacityCurrent(driverData.capacity_current);
        setCapacityMax(driverData.capacity_max);
      }

      // Realtime subscription
      channel = supabase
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
            setCapacityCurrent(updated.capacity_current);
            setCapacityMax(updated.capacity_max);
          }
        )
        .subscribe();
    };

    subscribeToCapacity();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    let channel: any;

    const subscribeToTrips = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      channel = supabase
        .channel("driver-trips-realtime")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "trips", filter: `driver_id=eq.${user.id}` },
          (payload) => {
            const { eventType, new: newTrip } = payload as any;

            if (eventType === "INSERT") {
              showNotification("🟢 New Tap-In detected!", "in");
            } else if (eventType === "UPDATE" && newTrip.status === "completed") {
              showNotification("🔵 Tap-Out detected!", "out");
            }
          }
        )
        .subscribe();
    };

    subscribeToTrips();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  // Magnetometer follow rotation
  useEffect(() => {
    let magSub: { remove: () => void } | null = null;
    if (isFollowing) {
      Magnetometer.setUpdateInterval(200);
      magSub = Magnetometer.addListener(({ x, y }) => {
        const raw = toHeading(x ?? 0, y ?? 0);
        if (smoothHeadingRef.current == null) smoothHeadingRef.current = raw;
        smoothHeadingRef.current = 0.8 * (smoothHeadingRef.current as number) + 0.2 * raw;
        const smoothed = smoothHeadingRef.current;
        setHeading(smoothed);

        if (location && mapRef.current) {
          mapRef.current.animateCamera({
            center: { latitude: location.latitude, longitude: location.longitude },
            heading: smoothed,
            pitch: 45,
            zoom: 17,
          });
        }
      });
    }
    return () => magSub?.remove?.();
  }, [isFollowing, location]);

  const toggleFollow = () => {
    setIsFollowing((prev) => {
      const newVal = !prev;
      if (!newVal && location && mapRef.current) {
        // Reset camera when unfollowing
        mapRef.current.animateCamera({
          center: { latitude: location.latitude, longitude: location.longitude },
          heading: 0,
          pitch: 0,
          zoom: 17,
        });
      }
      return newVal;
    });
  };

  const toggleMapType = () => setMapType((prev) => (prev === "standard" ? "hybrid" : "standard"));

  const showNotification = (msg: string, type: "in" | "out") => {
    setNotification({ message: msg, type });
    setTimeout(() => setNotification({ message: "", type: null }), 3000);
  };

  if (!tripLoaded) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#5C2928" />
          <Text style={styles.loadingText}>Loading trip...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const getCapacityColor = (current: number, max: number) => {
    if (!max || max === 0) return "rgba(0,255,0,255)";
    const ratio = current / max;

    if (current === 0) return "rgba(0,255,0,255)"; // Green when empty
    if (ratio >= 1) return "rgba(255,0,0,255)"; // Red when full
    if (ratio >= 0.5) return "rgba(255, 136, 0, 255)"; // Yellow when half
    return "rgba(0,255,0,255)"; // Default green for below half
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.mapContainer}>
        {loadingLocation ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#5C2928" />
            <Text style={styles.loadingText}>Searching location...</Text>
          </View>
        ) : (
          <MapView
            ref={mapRef}
            provider={PROVIDER_GOOGLE}
            style={{ flex: 1 }}
            initialRegion={{
              latitude: location?.latitude || 14.5995,
              longitude: location?.longitude || 120.9842,
              latitudeDelta: 0.01,
              longitudeDelta: 0.01,
            }}
            mapType={mapType}
            showsUserLocation
            showsMyLocationButton
            rotateEnabled
          >
            {path.length > 1 && (
              <Polyline coordinates={path} strokeColor="#ff0000" strokeWidth={4} />
            )}
          </MapView>
        )}
      </View>

      {!loadingLocation && (
        <>
          {iotStatus === "unknown" ? (
            <>
              <ActivityIndicator size="small" color="yellow" />
              <Text style={[styles.onlineText, { color: "yellow", marginLeft: 4 }]}>
                Connecting…
              </Text>
            </>
          ) : (
            <>
              <View style={styles.iotStatusBanner}>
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
          <View
            style={[
              styles.capacityContainer,
              { backgroundColor: getCapacityColor(capacityCurrent, capacityMax) },
            ]}
          >
            <Text style={styles.capacityText}>
              Passenger:{" "}
              <Text style={styles.capacityNumbers}>
                {capacityCurrent}/{capacityMax}
              </Text>
            </Text>
          </View>
          <TouchableOpacity
            style={[
              styles.mapTypeButton,
              mapType === "hybrid"
                ? { backgroundColor: "#5C2928" }
                : { backgroundColor: "#fff" },
            ]}
            onPress={toggleMapType}
          >
            <Text
              style={{
                color: mapType === "hybrid" ? "#fff" : "#5C2928",
                fontWeight: "bold",
              }}
            >
              {mapType === "standard" ? "Satellite" : "Standard"}
            </Text>
          </TouchableOpacity>


          <TouchableOpacity
            style={[styles.followButton, { backgroundColor: isFollowing ? "#5C2928" : "#fff" }]}
            onPress={toggleFollow}
          >
            <Text style={{ color: isFollowing ? "#fff" : "#5C2928", fontWeight: "bold" }}>
              {isFollowing ? "Unfollow" : "Follow"}
            </Text>
          </TouchableOpacity>

        </>
      )}

      {errorMsg && (
        <View style={{ padding: 10, backgroundColor: "#ffcdd2" }}>
          <Text style={{ color: "#b71c1c" }}>{errorMsg}</Text>
        </View>
      )}

      {notification.type && (
        <Animated.View
          entering={SlideInUp.duration(200)}
          exiting={SlideOutUp.duration(200)}
          style={[
            styles.notificationBanner,
            notification.type === "in" ? styles.inBanner : styles.outBanner,
          ]}
        >
          <Text style={styles.notificationText}>{notification.message}</Text>
        </Animated.View>
      )}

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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F2F4F8" },
  mapContainer: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 10, fontSize: 16, color: "#5C2928", fontWeight: "bold" },
  distanceOverlay: {
    position: "absolute",
    bottom: 90,
    left: 20,
    backgroundColor: "white",
    padding: 10,
    borderRadius: 8,
    elevation: 3,
  },
  distanceText: { fontSize: 16, fontWeight: "bold", color: "#5C2928" },
  mapTypeButton: {
    position: "absolute",
    bottom: 135,
    right: 20,
    backgroundColor: "#fff",
    borderRadius: 30,
    padding: 12,
    elevation: 4,
  },
  followButton: {
    position: "absolute",
    bottom: 90,
    right: 20,
    borderRadius: 30,
    paddingVertical: 12,
    paddingHorizontal: 20,
    elevation: 4,
  },
  notificationBanner: {
    position: "absolute",
    top: 60,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    elevation: 5,
    zIndex: 1000,
  },
  inBanner: { backgroundColor: "#2e7d32" },
  outBanner: { backgroundColor: "#1565c0" },
  notificationText: { color: "white", fontWeight: "bold", fontSize: 15 },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalBox: {
    backgroundColor: "#fff",
    padding: 25,
    borderRadius: 20,
    width: "80%",
    alignItems: "center",
    elevation: 10,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#5C2928",
    marginBottom: 8,
  },
  modalText: {
    fontSize: 16,
    textAlign: "center",
    marginBottom: 20,
    color: "#444",
  },
  iotStatusBanner: {
    position: "absolute",
    bottom: 135,
    left: 20,
    alignSelf: "center",
    backgroundColor: "white",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    elevation: 4,
    flexDirection: "row",
  },
  titleIcon: { color: "limegreen", fontSize: 20, marginRight: 1 },
  onlineText: { color: "limegreen", fontWeight: "bold", fontSize: 16 },
  capacityContainer: {
    position: "absolute",
    bottom: 95,
    left: 20,
    alignSelf: "center",
    backgroundColor: "white",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    elevation: 4,
    flexDirection: "row",
  },
  capacityText: {
    color: "white",
    fontSize: 16,
    fontWeight: "500",
  },
  capacityNumbers: {
    color: "#fff",
    fontWeight: "bold",
  },
  modalContent: {
    backgroundColor: "white",
    padding: 24,
    borderRadius: 12,
    alignItems: "center",
    width: "80%",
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
});
