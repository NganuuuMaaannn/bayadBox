import { supabase } from "@/supabase/supabaseClient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
import { useKeepAwake } from "expo-keep-awake";
import { useNavigation } from "@react-navigation/native";
import * as Location from "expo-location";
import { router, useLocalSearchParams } from "expo-router";
import { Magnetometer } from "expo-sensors";
import * as TaskManager from "expo-task-manager";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import MapView, { Polyline, PROVIDER_GOOGLE } from "react-native-maps";
import Animated, { SlideInUp, SlideOutUp } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import indanganRoute from "../../assets/routes/indangan.json";
import test_route_1 from "../../assets/routes/Test_Route_1.json";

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

      // Calculate new distance
      if (trip.path.length > 0) {
        const last = trip.path[trip.path.length - 1];
        const d = haversineDistance(last, { latitude, longitude });
        trip.distance += d;
      }

      trip.path.push({ latitude, longitude });
      await AsyncStorage.setItem("activeTrip", JSON.stringify(trip));

      // Optional: update Supabase driver location
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from("driver_location").upsert({
          driver_id: user.id,
          lat: latitude,
          lng: longitude,
          updated_at: new Date().toISOString(),
        });
      }

      console.log("📍 Background update:", latitude, longitude);
    }
  }
});

export default function DriverMap() {
  useKeepAwake();
  const { routeKey, enableGPS } = useLocalSearchParams();
  const ROUTES = [
    { label: "Indangan Route", value: "indangan", data: indanganRoute },
    { label: "Test Route", value: "test", data: test_route_1 },
  ];
  const selectedRoute = typeof routeKey === "string" ? routeKey : ROUTES[0].value;
  const selectedRouteData = ROUTES.find((r) => r.value === selectedRoute)?.data;
  const routeCoords =
    selectedRouteData?.features[0].geometry.coordinates
      .filter((coord: any) => Array.isArray(coord) && typeof coord[0] === "number" && typeof coord[1] === "number")
      .map((coord: any) => ({
        latitude: Number(coord[1]),
        longitude: Number(coord[0]),
      })) ?? [];

  const [location, setLocation] = useState<any>(null);
  const [path, setPath] = useState<{ latitude: number; longitude: number }[]>([]);
  const [distance, setDistance] = useState(0);
  const [startTime, setStartTime] = useState<Date | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [heading, setHeading] = useState<number>(0);
  const [mapType, setMapType] = useState<"standard" | "hybrid">("standard");
  const [loadingLocation, setLoadingLocation] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [tripActive, setTripActive] = useState(false);
  const [tripLoaded, setTripLoaded] = useState(false);
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [gpsActive, setGpsActive] = useState(false);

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

  useEffect(() => {
    if (enableGPS === "true") {
      console.log("✅ GPS Tracking Enabled");
      setGpsActive(true);
    }
  }, [enableGPS]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (appState.current.match(/inactive|background/) && nextState === "active") {
        console.log("App resumed — reconnecting realtime...");
        supabase.realtime.connect();
      }
      appState.current = nextState;
    });

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    return () => {
      (async () => {
        try {
          const hasStarted = await Location.hasStartedLocationUpdatesAsync(DRIVER_LOCATION_TASK);
          if (hasStarted) {
            await Location.stopLocationUpdatesAsync(DRIVER_LOCATION_TASK);
            console.log("🛑 Background task stopped (on swipe/back).");
          } else {
            console.log("⚠️ No background task to stop (safe to ignore).");
          }
        } catch (err) {
          // Prevent Expo crash when task not found
          if (String(err).includes("TaskNotFoundException")) {
            console.log("⚠️ Task not found — probably ended before cleanup.");
          } else {
            console.log("❌ GPS cleanup error:", err);
          }
        }
        setGpsActive(false);
      })();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      const restoreTrip = async () => {
        try {
          const saved = await AsyncStorage.getItem("activeTrip");
          if (saved) {
            const trip = JSON.parse(saved);
            if (trip.path?.length > 0) {
              setPath(trip.path);
              setDistance(trip.distance || 0);
              console.log("📍 Restored path on resume:", trip.path.length, "points");
            }
          }
        } catch (err) {
          console.log("⚠️ Failed to restore path on resume:", err);
        }
      };

      restoreTrip();
    }, [])
  );

  const navigation = useNavigation();

  // 👇 Handles both hardware back and swipe gesture exit
  useEffect(() => {
    const handleBeforeRemove = async () => {
      console.log("🔙 Leaving DriverMap — cleaning up GPS and saving trip...");

      try {
        const hasStarted = await Location.hasStartedLocationUpdatesAsync(DRIVER_LOCATION_TASK);
        if (hasStarted) {
          await Location.stopLocationUpdatesAsync(DRIVER_LOCATION_TASK);
          console.log("🛑 Background task stopped (on swipe/back).");
        }
        setGpsActive(false);

        // Preserve trip state so it shows "Resume Trip"
        const tripData = {
          routeKey: selectedRoute,
          path,
          distance,
          startTime,
        };
        await AsyncStorage.setItem("activeTrip", JSON.stringify(tripData));
      } catch (err) {
        console.log("⚠️ Cleanup on back failed:", err);
      }
    };

    const unsub = navigation.addListener("beforeRemove", handleBeforeRemove);
    return unsub;
  }, [navigation, path, distance, selectedRoute, startTime]);


  // 🆕 Load any saved trip (auto resume)
  useEffect(() => {
    const loadTrip = async () => {
      try {
        const saved = await AsyncStorage.getItem("activeTrip");
        if (saved) {
          const trip = JSON.parse(saved);
          setPath(trip.path || []);
          setDistance(trip.distance || 0);
          setStartTime(trip.startTime ? new Date(trip.startTime) : new Date());
          setTripActive(true);
        } else {
          setTripActive(false);
        }
      } catch (err) {
        console.log("❌ Failed to load trip:", err);
      } finally {
        setTripLoaded(true); // ✅ signal when done
      }
    };
    loadTrip();
  }, []);

  useEffect(() => {
    if (!tripLoaded || !tripActive || !gpsActive) return; // ✅ run only if all true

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

        // ✅ Start background tracking only when GPS active
        const hasStarted = await Location.hasStartedLocationUpdatesAsync(DRIVER_LOCATION_TASK);
        if (!hasStarted && gpsActive && !stopped) {
          await Location.startLocationUpdatesAsync(DRIVER_LOCATION_TASK, {
            accuracy: Location.Accuracy.BestForNavigation,
            distanceInterval: 1,
            timeInterval: 1000,
            showsBackgroundLocationIndicator: true,
            foregroundService: {
              notificationTitle: "BayadBox Driver Tracking",
              notificationBody: "Tracking your route in background...",
            },
          });
          console.log("📡 Background tracking started!");
        }

        setLoadingLocation(false);

        // ✅ Foreground updates
        locSub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.BestForNavigation,
            timeInterval: 1000,
            distanceInterval: 1,
          },
          async (loc) => {
            if (stopped) return; // prevent updates after finish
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
                      routeKey: selectedRoute,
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

            // ✅ Supabase driver location update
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
  }, [tripActive, gpsActive, tripLoaded]);

  // Magnetometer follow rotation (untouched)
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
    } else {
      if (location && mapRef.current) {
        mapRef.current.animateCamera({
          center: { latitude: location.latitude, longitude: location.longitude },
          heading: 0,
          pitch: 0,
          zoom: 17,
        });
      }
    }

    return () => magSub?.remove?.();
  }, [isFollowing, location]);

  const toggleFollow = () => setIsFollowing((prev) => !prev);
  const toggleMapType = () => setMapType((prev) => (prev === "standard" ? "hybrid" : "standard"));
  const toggleBack = () => router.push("/(drivertabs)/drivertrip");

  const showNotification = (msg: string, type: "in" | "out") => {
    setNotification({ message: msg, type });
    setTimeout(() => setNotification({ message: "", type: null }), 3000);
  };

  // Realtime subscription (unchanged)
  useEffect(() => {
    const channel = supabase
      .channel("realtime-driver-map")
      .on("postgres_changes", { event: "*", schema: "public", table: "trips" }, (payload) => {
        const { eventType, new: newTrip } = payload as any;
        if (eventType === "INSERT") {
          showNotification("🟢 New Tap-In detected!", "in");
        } else if (eventType === "UPDATE" && newTrip.status === "completed") {
          showNotification("🔵 Trip Completed!", "out");
        }
      })
      .subscribe();

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch (err) {
        console.log("⚠️ Cleanup error:", err);
      }
    };
  }, []);

  const handleFinish = async () => {
    try {
      console.log("🛑 Finishing trip...");

      // 🧩 1. Stop background service if running
      const hasStarted = await Location.hasStartedLocationUpdatesAsync(DRIVER_LOCATION_TASK);
      if (hasStarted) {
        await Location.stopLocationUpdatesAsync(DRIVER_LOCATION_TASK);
        console.log("🛑 Background task stopped.");
      }

      // 🧩 2. Turn off foreground GPS tracking
      setGpsActive(false);
      setTripActive(false);

      await new Promise((resolve) => setTimeout(resolve, 500));

      // 🧩 3. Remove saved data
      await AsyncStorage.removeItem("activeTrip");
      setPath([]);
      setDistance(0);
      setStartTime(null);

      // 🧩 4. Clear driver location in DB
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from("driver_location").delete().eq("driver_id", user.id);
        console.log("🧹 Cleared driver_location in Supabase");
      }

      // 🧩 5. Navigate to summary
      const endTime = new Date();
      const durationMin = Math.round(
        (endTime.getTime() - (startTime?.getTime() ?? endTime.getTime())) / 60000
      );

      router.push({
        pathname: "/(drivertabs)/driversummary",
        params: {
          route: ROUTES.find((r) => r.value === selectedRoute)?.label ?? "Unknown",
          distance: distance.toFixed(2),
          duration: durationMin.toString(),
          date: new Date().toDateString(),
        },
      });
    } catch (err) {
      console.log("❌ Error finishing trip:", err);
    }
  };

  useEffect(() => {
    const sub = AppState.addEventListener("change", async (state) => {
      if (state === "inactive" || state === "background") return;
      const hasStarted = await Location.hasStartedLocationUpdatesAsync(DRIVER_LOCATION_TASK);
      if (!tripActive && hasStarted) {
        await Location.stopLocationUpdatesAsync(DRIVER_LOCATION_TASK);
        console.log("🧹 GPS stopped after app resumed without active trip");
      }
    });
    return () => sub.remove();
  }, [tripActive]);

  if (!tripLoaded) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#5C2928" />
          <Text style={styles.loadingText}>Loading saved trip...</Text>
        </View>
      </SafeAreaView>
    );
  }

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
            {routeCoords.length > 1 && (
              <Polyline coordinates={routeCoords} strokeColor="#2196f3" strokeWidth={4} />
            )}
          </MapView>
        )}
      </View>

      {!loadingLocation && (
        <>
          <View style={styles.distanceOverlay}>
            <Text style={styles.distanceText}>Distance: {distance.toFixed(2)} km</Text>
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

          <TouchableOpacity style={styles.backButton} onPress={toggleBack}>
            <Text style={{ fontWeight: "bold", color: "#fff" }}>Back</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.finishButton}
            onPress={() => setShowFinishModal(true)}
          >
            <Text style={{ color: "#fff", fontWeight: "bold" }}>Finish</Text>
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
      <Modal
        transparent
        animationType="fade"
        visible={showFinishModal}
        onRequestClose={() => setShowFinishModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Finish Trip?</Text>
            <Text style={styles.modalText}>Are you sure you want to finish this trip?</Text>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, { backgroundColor: "green" }]}
                onPress={async () => {
                  setShowFinishModal(false);
                  await handleFinish();
                  await TaskManager.unregisterAllTasksAsync();
                  console.log("TaskManager unregistered.");
                }}
              >
                <Text style={styles.modalButtonText}>Yes</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, { backgroundColor: "red" }]}
                onPress={() => setShowFinishModal(false)}
              >
                <Text style={styles.modalButtonText}>No</Text>
              </TouchableOpacity>
            </View>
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
  backButton: {
    position: "absolute",
    bottom: 40,
    right: 20,
    borderRadius: 30,
    paddingVertical: 14,
    paddingHorizontal: 35,
    elevation: 4,
    backgroundColor: "#5C2928",
  },
  finishButton: {
    position: "absolute",
    bottom: 40,
    left: 20,
    backgroundColor: "#d32f2f",
    paddingVertical: 14,
    paddingHorizontal: 60,
    borderRadius: 30,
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
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
  },
  modalButton: {
    flex: 1,
    marginHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  modalButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
});
