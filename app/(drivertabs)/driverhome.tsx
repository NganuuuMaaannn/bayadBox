import { Entypo, Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

export default function DriverHome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const handleTapInTapOut = async () => {
    router.replace("/(drivertabs)/drivertapintapout");
  }

  const handleSummary = async () => {
    router.replace("/(drivertabs)/driversummary");
  }

  const logs = [
    {
      id: "1",
      rfid: "10382920",
      fare: "PHP N/A",
      tapIn: "06:00 AM",
      tapOut: "Pending",
      status: "pending",
      from: "Indangan Terminal",
      to: "N/A",
    },
    {
      id: "2",
      rfid: "10382921",
      fare: "PHP 35",
      tapIn: "06:00 AM",
      tapOut: "06:28 AM",
      status: "completed",
      from: "Indangan Terminal",
      to: "Gmall City Gate",
    },
    {
      id: "3",
      rfid: "10382922",
      fare: "PHP 35",
      tapIn: "06:00 AM",
      tapOut: "06:15 AM",
      status: "completed",
      from: "Indangan Terminal",
      to: "Cabantian",
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>BayadBox Driver</Text>
          <Text style={styles.subHeader}>Unit Plate#: ABC - 1234</Text>
        </View>

        {/* Right side: icon + text in row */}
        <View style={styles.statusContainer}>
          <Entypo style={styles.titleIcon} name="dot-single" />
          <Text style={styles.onlineText}>Online</Text>
        </View>
      </View>

      <ScrollView 
        style={styles.scrollArea}
        contentContainerStyle={[
          styles.scrollContainer,
          { paddingBottom: insets.bottom + (insets.bottom > 0 ? 80 : 120) }, 
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Tap-In / Tap-Out Log */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Tap-In / Tap-Out Log</Text>
            <TouchableOpacity onPress={handleTapInTapOut}>
              <Text style={styles.seeAll}>SEE ALL</Text>
            </TouchableOpacity>
          </View>

          {logs.map((log, index) => (
            <View key={log.id || index} style={styles.logCard}>
              {/* Left Section */}
              <View style={styles.leftSection}>
                {/* Avatar + Text */}
                <View style={styles.row}>
                  <Ionicons
                    name="person-circle"
                    size={40}
                    color="black"
                    style={styles.avatar}
                  />
                  <View>
                    <Text style={styles.rfid}>RFID: {log.rfid}</Text>
                    <Text style={styles.fare}>{log.fare}</Text>
                  </View>
                </View>

                {/* Status Box full width under */}
                <View
                  style={[
                    styles.statusBox,
                    log.status === "pending" ? styles.pending : styles.completed,
                  ]}
                >
                  <Text style={styles.statusText}>
                    {log.status === "pending" ? "Pending Tap-Out" : "Completed"}
                  </Text>
                </View>
              </View>

              {/* Right Section */}
              <View style={styles.rightSection}>
                {/* Tap-In */}
                <View style={styles.block}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.label}>Tap-In</Text>
                    <Text style={styles.terminal}>{log.from.split(" ")[0]}</Text>
                  </View>
                  <View style={styles.rowBetween}>
                    <Text style={styles.time}>{log.tapIn}</Text>
                    <Text style={styles.terminal}>
                      {log.from.includes("Terminal") ? "Terminal" : ""}
                    </Text>
                  </View>
                </View>

                {/* Divider */}
                <View style={styles.divider} />

                {/* Tap-Out */}
                <View style={styles.block}>
                  <Text style={styles.label}>Tap-Out</Text>
                  <View style={styles.rowBetween}>
                    <Text
                      style={[
                        styles.time,
                        log.status === "pending" ? { color: "red" } : { color: "black" },
                      ]}
                    >
                      {log.tapOut}
                    </Text>
                    <Text style={styles.terminal}>{log.to}</Text>
                  </View>
                </View>
              </View>
            </View>
          ))}
        </View>

        {/* Summary */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Summary</Text>
            <TouchableOpacity onPress={handleSummary}>
              <Text style={styles.seeAll}>SEE ALL</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Date: July 8, 2025</Text>
              <Text style={styles.summaryValue}>Fare Calculated</Text>
              <Text style={styles.summaryFare}>PHP 504</Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryValue}>Trip Summary</Text>
              <Text style={styles.summaryText}>Route: Indangan to San Pedro</Text>
              <Text style={styles.summaryText}>Distance: 8.8 km</Text>
              <Text style={styles.summaryText}>
                Trip Duration: 2 hours 21 minutes
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: "#F2F4F8" 
  },
  scrollContainer: { 
    paddingHorizontal: 16,
    paddingBottom: 20, 
  },
  scrollArea: {
    flex: 1,
  },

  // Header
  header: {
    backgroundColor: "#5C2928",
    padding: 20,
    borderRadius: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    margin: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
  },
  subHeader: {
    color: "#fff",
    fontSize: 10,
    marginTop: 2,
  },
  statusContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  titleIcon: {
    color: "limegreen",
    fontSize: 20,
    marginRight: 1,
  },
  onlineText: {
    color: "limegreen",
    fontWeight: "bold",
  },

  // Section
  section: { 
    marginTop: 0 
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  sectionTitle: { 
    fontWeight: "bold", 
    fontSize: 16 
  },
  seeAll: { 
    color: "#5C2928", 
    fontWeight: "bold" 
  },

  // Log Cards
  logCard: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    elevation: 3,
    shadowOpacity: 0.2,
    shadowRadius: 0.3,
  },
  leftSection: {
    flex: 1,
    flexDirection: "column",
    alignItems: "flex-start",
    paddingRight: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  avatar: {
    marginRight: 6,
  },
  rfid: {
    fontWeight: "bold",
    fontSize: 13,
  },
  fare: {
    fontSize: 13,
    color: "#444",
  },
  statusBox: {
    marginTop: 14,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  pending: {
    backgroundColor: "red",
  },
  statusText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 12,
  },
  completed: { 
    backgroundColor: "green" 
  },

  rightSection: {
    flex: 1,
    paddingLeft: 12,
    borderLeftWidth: 1,
    borderLeftColor: "#eee",
  },
  block: {
    marginBottom: 6,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: {
    fontWeight: "bold",
    fontSize: 13,
  },
  time: {
    fontSize: 13,
    fontWeight: "500",
  },
  terminal: {
    fontSize: 12,
    color: "#666",
  },
  divider: {
    height: 1,
    backgroundColor: "#eee",
    marginVertical: 6,
  },

  // Summary
  summaryRow: { 
    flexDirection: "row", 
    gap: 10 
  },
  summaryCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 12,
    elevation: 3,
    shadowOpacity: 0.2,
    shadowRadius: 0.3,
  },
  summaryLabel: { 
    fontSize: 12, 
    color: "#666", 
    marginBottom: 20 
  },
  summaryValue: { 
    fontSize: 14, 
    fontWeight: "bold", 
    marginVertical: 4, 
  },
  summaryFare: { 
    fontSize: 18, 
    fontWeight: "bold", 
    color: "#000" 
  },
  summaryText: { 
    fontSize: 12, 
    color: "#444" 
  },
});
