import * as Location from "expo-location";
import { router, useLocalSearchParams } from "expo-router";
import { Magnetometer } from "expo-sensors";
import React, { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import MapView, { Polyline, PROVIDER_GOOGLE } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";
import indanganRoute from "../../assets/routes/indangan.json";
import schooltestRoute from "../../assets/routes/school_test.json";
import testRoute from "../../assets/routes/test_route.json";
import { useKeepAwake } from "expo-keep-awake";


/** 🔹 Haversine distance (km) */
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

/** 🔹 Small reusable button */
const FloatingButton = ({
  label,
  onPress,
  style,
  active = false,
}: {
  label: string;
  onPress: () => void;
  style?: any;
  active?: boolean;
}) => (
  <TouchableOpacity
    style={[styles.btn, style, active && { backgroundColor: "#5C2928" }]}
    onPress={onPress}
  >
    <Text style={{ color: active ? "#fff" : "#5C2928", fontWeight: "bold" }}>
      {label}
    </Text>
  </TouchableOpacity>
);

export default function DriverMap() {
  useKeepAwake();
  
  const { routeKey } = useLocalSearchParams();
  const ROUTES = [
    { label: "Indangan Route", value: "indangan", data: indanganRoute },
    { label: "Test Route", value: "test", data: testRoute },
    { label: "School Test Route", value: "schooltest", data: schooltestRoute },
  ];

  const selectedRoute = typeof routeKey === "string" ? routeKey : ROUTES[0].value;
  const selectedRouteData = ROUTES.find((r) => r.value === selectedRoute)?.data;

  /** ✅ Memoized route coordinates */
  const routeCoords = useMemo(() => {
    const coords = selectedRouteData?.features[0].geometry.coordinates || [];
    return coords
      .filter(
        (coord: any) =>
          Array.isArray(coord) &&
          typeof coord[0] === "number" &&
          typeof coord[1] === "number"
      )
      .map((coord: any) => ({
        latitude: coord[1],
        longitude: coord[0],
      }));
  }, [selectedRouteData]);

  const [location, setLocation] = useState<any>(null);
  const [path, setPath] = useState<{ latitude: number; longitude: number }[]>([]);
  const [distance, setDistance] = useState(0);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [heading, setHeading] = useState<number>(0);
  const [mapType, setMapType] = useState<"standard" | "hybrid">("hybrid");
  const [loadingLocation, setLoadingLocation] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);

  const mapRef = useRef<MapView>(null);
  const smoothHeadingRef = useRef<number | null>(null);
  const lastAnimTime = useRef(0);
  const lastDistUpdate = useRef(0);

  /** 🔹 Convert magnetometer x/y to compass heading */
  const toHeading = (x: number, y: number) => {
    let angle = Math.atan2(-x, y) * (180 / Math.PI);
    if (angle < 0) angle += 360;
    return angle;
  };

  /** 📍 Location watcher with anti-scribble filtering */
  useEffect(() => {
    let locSub: Location.LocationSubscription | null = null;

    (async () => {
      setLoadingLocation(true);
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

        mapRef.current?.animateCamera({
          center: current.coords,
          pitch: 45,
          zoom: 17,
        });

        locSub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.BestForNavigation,
            timeInterval: 3000,
            distanceInterval: 5,
          },
          (loc) => {
            const newCoord = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
            setLocation(loc.coords);

            setPath((prev) => {
              if (prev.length === 0) return [newCoord];
              const last = prev[prev.length - 1];
              const d = haversineDistance(last, newCoord);

              // 🧩 Anti-scribble filter: ignore noise & smooth coordinates
              if (d > 0.015 && d < 1.0) { // ignore <15m jitter and >1km jumps
                const smooth = {
                  latitude: last.latitude * 0.8 + newCoord.latitude * 0.2,
                  longitude: last.longitude * 0.8 + newCoord.longitude * 0.2,
                };

                if (Date.now() - lastDistUpdate.current > 2000) {
                  setDistance((dist) => dist + d);
                  lastDistUpdate.current = Date.now();
                }

                return [...prev, smooth];
              }
              return prev;
            });

            if (isFollowing && mapRef.current) {
              if (Date.now() - lastAnimTime.current > 1000) {
                mapRef.current.animateCamera({
                  center: newCoord,
                  heading,
                  pitch: 45,
                  zoom: 17,
                });
                lastAnimTime.current = Date.now();
              }
            }
          }
        );
      } catch {
        setErrorMsg("Current location unavailable. Turn on GPS.");
        setLoadingLocation(false);
      }
    })();

    return () => {
      try {
        locSub?.remove();
      } catch {}
    };
  }, []); // runs once

  /** 🧭 Magnetometer updates */
  useEffect(() => {
    let magSub: { remove: () => void } | null = null;

    if (isFollowing) {
      Magnetometer.setUpdateInterval(200);
      magSub = Magnetometer.addListener(({ x, y }) => {
        const raw = toHeading(x ?? 0, y ?? 0);
        if (smoothHeadingRef.current == null) smoothHeadingRef.current = raw;
        smoothHeadingRef.current =
          0.8 * (smoothHeadingRef.current as number) + 0.2 * raw;
        const smoothed = smoothHeadingRef.current;
        setHeading(smoothed);

        if (location && mapRef.current) {
          if (Date.now() - lastAnimTime.current > 1000) {
            mapRef.current.animateCamera({
              center: location,
              heading: smoothed,
              pitch: 45,
              zoom: 17,
            });
            lastAnimTime.current = Date.now();
          }
        }
      });
    } else if (location && mapRef.current) {
      mapRef.current.animateCamera({
        center: location,
        heading: 0,
        pitch: 0,
        zoom: 17,
      });
    }

    return () => magSub?.remove?.();
  }, [isFollowing, location]);

  /** 🔘 Handlers */
  const toggleFollow = useCallback(() => setIsFollowing((prev) => !prev), []);
  const toggleMapType = useCallback(
    () => setMapType((prev) => (prev === "standard" ? "hybrid" : "standard")),
    []
  );
  const handleFinish = useCallback(() => {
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
  }, [startTime, distance, selectedRoute]);

  const handleBack = useCallback(() => {
    router.push("/(drivertabs)/drivertrip");
  }, []);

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
            <Text style={styles.distanceText}>
              Distance: {distance.toFixed(2)} km
            </Text>
          </View>

          <FloatingButton
            label={mapType === "standard" ? "Satellite" : "Standard"}
            onPress={toggleMapType}
            style={styles.mapTypeButton}
          />
          <FloatingButton
            label={isFollowing ? "Unfollow" : "Follow"}
            onPress={toggleFollow}
            style={styles.followButton}
            active={isFollowing}
          />
          <FloatingButton
            label="Back"
            onPress={handleBack}
            style={styles.backButton}
            active
          />
          <FloatingButton
            label="Finish"
            onPress={handleFinish}
            style={styles.finishButton}
            active
          />
        </>
      )}

      {errorMsg && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

/** 🎨 Styles */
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
  btn: {
    position: "absolute",
    borderRadius: 30,
    paddingVertical: 12,
    paddingHorizontal: 20,
    elevation: 4,
    backgroundColor: "#fff",
  },
  mapTypeButton: { bottom: 135, right: 20 },
  followButton: { bottom: 90, right: 20 },
  backButton: { bottom: 40, right: 20, backgroundColor: "#5C2928" },
  finishButton: { bottom: 40, left: 20, backgroundColor: "#d32f2f" },
  errorBox: { padding: 10, backgroundColor: "#ffcdd2" },
  errorText: { color: "#b71c1c" },
});
