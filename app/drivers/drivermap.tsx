import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager"; // ✅ added
import { router, useLocalSearchParams } from "expo-router";
import { Magnetometer } from "expo-sensors";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View, Modal } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import MapView, { Polyline, PROVIDER_GOOGLE } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";
import indanganRoute from "../../assets/routes/indangan.json";
import test_route_1 from "../../assets/routes/Test_Route_1.json";
// import schooltestRoute from "../../assets/routes/school_test.json";
// import testRoute from "../../assets/routes/Test_Route_1.json";
import { useKeepAwake } from "expo-keep-awake";
import { supabase } from "@/supabase/supabaseClient";
import Animated, { SlideInUp, SlideOutUp } from "react-native-reanimated";

const LOCATION_TASK = "background-location-task";

// ✅ Define background tracking task
TaskManager.defineTask(
  LOCATION_TASK,
  async ({ data, error }: TaskManager.TaskManagerTaskBody<Location.LocationObject>) => {
    if (error) {
      console.error("Background location error:", error);
      return;
    }

    const { locations } = data as any;
    if (locations && locations.length > 0) {
      const latest = locations[0].coords;
      console.log("📍 Background location:", latest);
      // Optional: You can save the latest coords to Supabase here if desired
    }
  }
);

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

export default function DriverMap() {
  useKeepAwake();
  const { routeKey } = useLocalSearchParams();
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
  const [mapType, setMapType] = useState<"standard" | "hybrid">("hybrid");
  const [loadingLocation, setLoadingLocation] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [notification, setNotification] = useState<{ message: string; type: "in" | "out" | null }>({
    message: "",
    type: null,
  });

  const [confirmVisible, setConfirmVisible] = useState(false);

  const toHeading = (x: number, y: number) => {
    let angle = Math.atan2(-x, y) * (180 / Math.PI);
    if (angle < 0) angle += 360;
    return angle;
  };

  const mapRef = useRef<MapView>(null);
  const smoothHeadingRef = useRef<number | null>(null);

  // ✅ Add background location tracking start
  const startBackgroundTracking = async () => {
    const { status: fg } = await Location.requestForegroundPermissionsAsync();
    const { status: bg } = await Location.requestBackgroundPermissionsAsync();
    if (fg !== "granted" || bg !== "granted") {
      setErrorMsg("Location permission not granted.");
      return;
    }

    const alreadyRunning = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK);
    if (!alreadyRunning) {
      await Location.startLocationUpdatesAsync(LOCATION_TASK, {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 1000, // 1s update
        distanceInterval: 0.5, // meters
        showsBackgroundLocationIndicator: true,
        pausesUpdatesAutomatically: false,
        foregroundService: {
          notificationTitle: "BayadBox Driver Active",
          notificationBody: "Tracking trip in background...",
        },
      });
      console.log("✅ Background tracking started");
    }
  };

  // 🔹 Location watcher (runs ONCE)
  useEffect(() => {
    let locSub: Location.LocationSubscription | null = null;

    (async () => {
      setLoadingLocation(true);
      await startBackgroundTracking(); // ✅ Start background tracking

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setErrorMsg("Permission to access location was denied");
        setLoadingLocation(false);
        return;
      }

      try {
        const current = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.BestForNavigation,
        });
        setLocation(current.coords);
        setPath([{ latitude: current.coords.latitude, longitude: current.coords.longitude }]);
        setStartTime(new Date());
        setLoadingLocation(false);

        if (mapRef.current) {
          mapRef.current.animateCamera({
            center: {
              latitude: current.coords.latitude,
              longitude: current.coords.longitude,
            },
            pitch: 45,
            zoom: 17,
          });
        }

        // ✅ watch updates continuously in foreground
        locSub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.BestForNavigation,
            timeInterval: 1000,
            distanceInterval: 0.5,
          },
          (loc) => {
            const newCoord = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
            setLocation(loc.coords);
            setPath((prev) => {
              if (prev.length === 0) return [newCoord];
              const last = prev[prev.length - 1];

              const d = haversineDistance(last, newCoord);
              if (d > 0.005) {
                setDistance((dist) => dist + d);
                return [...prev, newCoord];
              }
              return prev;
            });

            if (isFollowing && mapRef.current) {
              mapRef.current.animateCamera({
                center: newCoord,
                heading,
                pitch: 45,
                zoom: 17,
              });
            }
          }
        );
      } catch {
        setErrorMsg("Current location unavailable. Turn on GPS.");
        setLoadingLocation(false);
      }
    })();

    return () => locSub?.remove();
  }, []); // ✅ no design change

  // 🔹 Magnetometer for heading (same)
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

  // 🔹 Supabase Realtime (unchanged)
  const showNotification = (msg: string, type: "in" | "out") => {
    setNotification({ message: msg, type });
    setTimeout(() => setNotification({ message: "", type: null }), 3000);
  };

  useEffect(() => {
    const channel = supabase
      .channel("realtime-driver-map")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "trips" },
        (payload) => {
          const { eventType, new: newTrip } = payload as any;

          if (eventType === "INSERT") {
            showNotification("🟢 New Tap-In detected!", "in");
          } else if (eventType === "UPDATE" && newTrip.status === "completed") {
            showNotification("🔵 Trip Completed!", "out");
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // ✅ Finish trip
  const handleFinish = () => {
    setConfirmVisible(true); // show confirmation modal
  };

  const confirmFinishTrip = async () => {
    setConfirmVisible(false);
    await Location.stopLocationUpdatesAsync("background-location-task");
    await AsyncStorage.removeItem("tripActive"); // ✅ reset trip flag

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
  };

  const toggleFollow = () => setIsFollowing((prev) => !prev);
  const toggleMapType = () => setMapType((prev) => (prev === "standard" ? "hybrid" : "standard"));
  const toggleBack = () => router.push("/(drivertabs)/drivertrip");

  // ✅ UI (unchanged)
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
            showsUserLocation={true}
            showsMyLocationButton={true}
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
          {/* Distance overlay */}
          <View style={styles.distanceOverlay}>
            <Text style={styles.distanceText}>Distance: {distance.toFixed(2)} km</Text>
          </View>

          <TouchableOpacity style={styles.mapTypeButton} onPress={toggleMapType}>
            <Text style={{ color: "#5C2928", fontWeight: "bold" }}>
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

          <TouchableOpacity style={styles.finishButton} onPress={handleFinish}>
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
            notification.type === "in"
              ? styles.inBanner
              : styles.outBanner,
          ]}
        >
          <Text style={styles.notificationText}>{notification.message}</Text>
        </Animated.View>
      )}

      {/* ✅ Confirmation Modal */}
      <Modal
        visible={confirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalText}>Are you sure you want to finish this trip?</Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: "green" }]}
                onPress={confirmFinishTrip}
              >
                <Text style={{ color: "white", fontWeight: "bold" }}>Yes</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: "#5C2928" }]}
                onPress={() => setConfirmVisible(false)}
              >
                <Text style={{ color: "white", fontWeight: "bold" }}>No</Text>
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
    backgroundColor: "white",
    borderRadius: 12,
    padding: 20,
    width: "80%",
    alignItems: "center",
    elevation: 5,
  },
  modalText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    textAlign: "center",
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "80%",
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    marginHorizontal: 5,
    alignItems: "center",
  },
});