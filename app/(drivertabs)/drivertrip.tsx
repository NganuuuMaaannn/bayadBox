import { useEffect, useState, useRef } from "react";
import { StyleSheet, Text, View, Image, TouchableOpacity, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Entypo } from "@expo/vector-icons";
import MapView, { Polyline, PROVIDER_GOOGLE, Marker } from "react-native-maps";
import * as Location from "expo-location";
import { Magnetometer } from "expo-sensors";

export default function DriverTrip() {
  const [location, setLocation] = useState<any>(null);
  const [path, setPath] = useState<{ latitude: number; longitude: number }[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [heading, setHeading] = useState<number>(0);
  const [mapType, setMapType] = useState<"standard" | "hybrid">("hybrid");
  const [loadingLocation, setLoadingLocation] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);

  const mapRef = useRef<MapView>(null);
  const smoothHeadingRef = useRef<number | null>(null);

  // ✅ Corrected heading function (matches Google Maps in portrait)
  const toHeading = (x: number, y: number) => {
    let angle = Math.atan2(-x, y) * (180 / Math.PI); // flipped x
    if (angle < 0) angle += 360;
    return angle; // 0=N, 90=E, 180=S, 270=W
  };

  // 🔹 Location watcher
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
          accuracy: Location.Accuracy.Balanced,
        });
        setLocation(current.coords);
        setPath([{ latitude: current.coords.latitude, longitude: current.coords.longitude }]);
        setLoadingLocation(false);

        locSub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 2000,
            distanceInterval: 1,
          },
          (loc) => {
            const newCoord = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
            setLocation(loc.coords);
            setPath((prev) => [...prev, newCoord]);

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
  }, []);

  // 🔹 Magnetometer effect – only runs when following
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

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Trip</Text>
        <Entypo style={styles.titleIcon} name="location" />
      </View>

      <View style={{ flex: 1, marginHorizontal: 12 }}>
        {loadingLocation ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#5C2928" />
            <Text style={styles.loadingText}>Searching location...</Text>
          </View>
        ) : (
          <MapView
            ref={mapRef}
            provider={PROVIDER_GOOGLE}
            style={styles.map}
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
            {/* Polyline for path */}
            {path.length > 1 && (
              <Polyline coordinates={path} strokeColor="#ff0000" strokeWidth={4} />
            )}

          </MapView>
        )}
      </View>

      {!loadingLocation && (
        <>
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
        </>
      )}

      {errorMsg && (
        <View style={{ padding: 10, backgroundColor: "#ffcdd2" }}>
          <Text style={{ color: "#b71c1c" }}>{errorMsg}</Text>
        </View>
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
    margin: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerTitle: { 
    fontSize: 20, 
    fontWeight: "bold", 
    color: "#fff" 
  },
  titleIcon: { 
    color: "white", 
    fontSize: 28 
  },
  map: { 
    flex: 1 
  },
  loadingContainer: { 
    flex: 1, 
    justifyContent: "center", 
    alignItems: "center" 
  },
  loadingText: { 
    marginTop: 10, 
    fontSize: 16, 
    color: "#5C2928", 
    fontWeight: "bold" 
  },
  mapTypeButton: {
    position: "absolute",
    bottom: 140,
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
    borderWidth: 1,
    borderColor: "#5C2928",
  },
});
