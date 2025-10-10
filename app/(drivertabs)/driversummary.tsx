import { useLocalSearchParams } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function DriverSummary() {
  const { route, distance, duration, date } = useLocalSearchParams();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Summary</Text>
          <Text style={styles.subHeader}>As of {date}</Text>
        </View>
        <MaterialIcons style={styles.titleIcon} name="summarize" />
      </View>

      <ScrollView style={styles.scrollArea}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryValue}>Trip Summary</Text>
          <Text style={styles.summaryText}>Route: {route}</Text>
          <Text style={styles.summaryText}>Distance: {distance} km</Text>
          <Text style={styles.summaryText}>Duration: {duration} min</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F2F4F8" },
  scrollArea: { flex: 1, padding: 16 },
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
  subHeader: { color: "white", fontSize: 10, fontWeight: "bold", marginTop: 5 },
  titleIcon: { color: "white", fontSize: 28 },
  summaryCard: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 16,
    elevation: 3,
  },
  summaryValue: { fontSize: 18, fontWeight: "bold", marginBottom: 8 },
  summaryText: { fontSize: 14, color: "#444", marginBottom: 4 },
});
