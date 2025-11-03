import { Entypo } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import { router } from "expo-router";
import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";

const ROUTES = [
  { label: "Indangan Route", value: "indangan" },
  { label: "Test Route", value: "test" },
];

export default function RouteSelectScreen() {
  const [selectedRoute, setSelectedRoute] = useState(ROUTES[0].value);
  const [activeTrip, setActiveTrip] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // 🧭 Load trip status
  const checkActiveTrip = useCallback(async () => {
    const storedTrip = await AsyncStorage.getItem("activeTrip");
    setActiveTrip(!!storedTrip);
  }, []);

  useFocusEffect(
    useCallback(() => {
      checkActiveTrip();
    }, [checkActiveTrip])
  );

  useEffect(() => {
    checkActiveTrip();
  }, [checkActiveTrip]);

  // 🔄 Swipe-down handler
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await checkActiveTrip();
    setTimeout(() => setRefreshing(false), 800); // small delay for nice feel
  }, [checkActiveTrip]);

  // ▶️ Start or resume trip
  const handleStartOrResume = async () => {
    if (!activeTrip) {
      const newTrip = {
        routeKey: selectedRoute,
        startTime: new Date().toISOString(),
        path: [],
        distance: 0,
      };
      await AsyncStorage.setItem("activeTrip", JSON.stringify(newTrip));
    }
    router.push({
      pathname: "/drivers/drivermap",
      params: { routeKey: selectedRoute, enableGPS: "true" },
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={["#5C2928"]}
          />
        }
      >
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

          <TouchableOpacity style={styles.rfidButton} onPress={handleStartOrResume}>
            <Text style={styles.buttonText}>
              {activeTrip ? "Resume Trip" : "Start Trip"}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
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
    color: "#fff",
  },
  titleIcon: { color: "white", fontSize: 28 },
  selectRoute: {
    flex: 1,
    margin: 12,
    marginTop: 50,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 20,
  },
  picker: {
    width: "100%",
    marginBottom: 20,
  },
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
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
});
