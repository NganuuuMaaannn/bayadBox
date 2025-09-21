import { Entypo } from "@expo/vector-icons";
import React, { useEffect, useState, useRef } from "react";
import { StyleSheet, Text, View, Image, TouchableOpacity, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MapView, { Polyline, PROVIDER_GOOGLE, Marker } from "react-native-maps";
import * as Location from "expo-location";

export default function DriverTrip() {
  const [location, setLocation] = useState<any>(null);
  const [path, setPath] = useState<{ latitude: number; longitude: number }[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [heading, setHeading] = useState<number>(0);
  const [mapType, setMapType] = useState<"standard" | "hybrid">("hybrid");
  const [loadingLocation, setLoadingLocation] = useState(true); // 👈 added
  const mapRef = useRef<MapView>(null);

  useEffect(() => {
    (async () => {
      setLoadingLocation(true);

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setErrorMsg("Permission to access location was denied");
        setLoadingLocation(false);
        return;
      }

      try {
        const current = await Location.getCurrentPositionAsync({});
        setLocation(current.coords);
        setPath([
          {
            latitude: current.coords.latitude,
            longitude: current.coords.longitude,
          },
        ]);

        // 👇 center map once fetched
        if (mapRef.current) {
          mapRef.current.animateCamera({
            center: {
              latitude: current.coords.latitude,
              longitude: current.coords.longitude,
            },
            zoom: 17,
          });
        }

        setLoadingLocation(false);

        // watch location
        await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            timeInterval: 1000,
            distanceInterval: 1,
          },
          (loc) => {
            const newCoord = {
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
            };
            setLocation(loc.coords);
            setPath((prev) => [...prev, newCoord]);

            // 👇 auto-center on each update
            if (mapRef.current) {
              mapRef.current.animateCamera({
                center: {
                  latitude: loc.coords.latitude,
                  longitude: loc.coords.longitude,
                },
                zoom: 17,
              });
            }
          }
        );

        // watch heading
        await Location.watchHeadingAsync((data) => {
          setHeading(data.trueHeading || data.magHeading);
        });
      } catch {
        setErrorMsg("Current location is unavailable. Turn on GPS.");
        setLoadingLocation(false);
      }
    })();
  }, []);

  const centerMapOnUser = () => {
    if (location && mapRef.current) {
      mapRef.current.animateCamera({
        center: {
          latitude: location.latitude,
          longitude: location.longitude,
        },
        zoom: 17,
      });
    }
  };

  const toggleMapType = () => {
    setMapType((prev) => (prev === "standard" ? "hybrid" : "standard"));
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Trip</Text>
        <Entypo style={styles.titleIcon} name="location" />
      </View>

      {/* Map Section */}
      <View style={{ flex: 1, marginHorizontal: 12 }}>
        {loadingLocation ? (
          // 👇 Show loading overlay while fetching GPS
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#5C2928" />
            <Text style={styles.loadingText}>Searching location...</Text>
          </View>
        ) : (
          <MapView
            ref={mapRef}
            provider={PROVIDER_GOOGLE}
            style={styles.map}
            // 👇 only show region when location is available
            initialRegion={
              location
                ? {
                    latitude: location.latitude,
                    longitude: location.longitude,
                    latitudeDelta: 0.01,
                    longitudeDelta: 0.01,
                  }
                : undefined // no region until GPS ready
            }
            showsUserLocation={false}
            followsUserLocation={false}
            mapType={mapType}
            rotateEnabled={true}
          >
            {/* Draw path */}
            {path.length > 1 && (
              <Polyline coordinates={path} strokeColor="#ff0000" strokeWidth={4} />
            )}

            {/* Custom PNG marker */}
            {location && (
              <Marker
                coordinate={{
                  latitude: location.latitude,
                  longitude: location.longitude,
                }}
                anchor={{ x: 0.5, y: 0.5 }}
                flat={true}
              >
                <Image
                  source={require("../../assets/images/myPointer.png")}
                  style={{
                    width: 40,
                    height: 40,
                    resizeMode: "contain",
                    transform: [{ rotate: `${heading}deg` }],
                  }}
                />
              </Marker>
            )}
          </MapView>
        )}
      </View>

      {/* Buttons */}
      {!loadingLocation && (
        <>
          <TouchableOpacity style={styles.centerButton} onPress={centerMapOnUser}>
            <Entypo name="location-pin" size={24} color="#5C2928" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.mapTypeButton} onPress={toggleMapType}>
            <Text style={{ color: "#5C2928", fontWeight: "bold" }}>
              {mapType === "standard" ? "Satellite" : "Standard"}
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
  container: {
    flex: 1,
    backgroundColor: "#F2F4F8",
  },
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
    color: "#fff",
  },
  titleIcon: {
    color: "white",
    fontSize: 28,
  },
  map: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F2F4F8",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#5C2928",
    fontWeight: "bold",
  },
  centerButton: {
    position: "absolute",
    bottom: 140,
    right: 20,
    backgroundColor: "#fff",
    borderRadius: 30,
    padding: 12,
    elevation: 4,
  },
  mapTypeButton: {
    position: "absolute",
    bottom: 90,
    right: 20,
    backgroundColor: "#fff",
    borderRadius: 30,
    padding: 12,
    elevation: 4,
  },
});
