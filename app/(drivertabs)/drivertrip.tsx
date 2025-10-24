import { Entypo } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import { router } from "expo-router";
import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Location from "expo-location";
import { supabase } from "@/supabase/supabaseClient";

const ROUTES = [
  { label: "Indangan Route", value: "indangan" },
  { label: "Test Route", value: "test" },
  { label: "Test School Route", value: "schooltest" }
];

export default function RouteSelectScreen() {
  const [selectedRoute, setSelectedRoute] = useState(ROUTES[0].value);
  const [tripStarted, setTripStarted] = useState(false);

  const startDriverLocationUpdates = async (driver_id: string) => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Location Permission Required", "Please enable location to start trip.");
      return;
    }

    Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 3000,
        distanceInterval: 1
      },
      async (pos) => {
        const { latitude, longitude } = pos.coords;

        await supabase
          .from("driver_location")
          .upsert({
            driver_id,
            lat: latitude,
            lng: longitude,
            updated_at: new Date().toISOString(),
          });
      }
    );
  };

  const handleStart = async () => {
    setTripStarted(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    startDriverLocationUpdates(user.id);

    router.push({
      pathname: "/drivers/drivermap",
      params: { routeKey: selectedRoute, tripActive: "true" }
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Trip</Text>
        <Entypo style={styles.titleIcon} name="location" />
      </View>

      <View style={styles.selectRoute}>
        <Text style={styles.title}>Select Route</Text>

        <Picker
          selectedValue={selectedRoute}
          onValueChange={setSelectedRoute}
          style={styles.picker}
        >
          {ROUTES.map((route) => (
            <Picker.Item key={route.value} label={route.label} value={route.value} />
          ))}
        </Picker>

        <TouchableOpacity style={styles.rfidButton} onPress={handleStart}>
          <Text style={styles.buttonText}>{tripStarted ? "Trip Started" : "Start Trip"}</Text>
        </TouchableOpacity>
      </View>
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
  headerTitle: { fontSize: 20, fontWeight: "bold", color: "#fff" },
  titleIcon: { color: "white", fontSize: 28 },
  selectRoute: { flex: 1, margin: 12, marginTop: 50 },
  title: { fontSize: 24, fontWeight: "bold", marginBottom: 20 },
  picker: { width: '100%', marginBottom: 20 },
  rfidButton: {
    backgroundColor: "#5C2928",
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: "center",
    width: "100%",
    marginTop: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
});
