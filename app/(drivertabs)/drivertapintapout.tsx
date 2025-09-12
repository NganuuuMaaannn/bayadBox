import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

export default function DriverTapInTapOut() {
  const insets = useSafeAreaInsets();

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
    <SafeAreaView style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Tap-In/Tap-Out Logs</Text>
          <Text style={styles.subHeader}>As of July 8, 2025</Text>
        </View>
        <Ionicons style={styles.titleIcon} name="card" />
      </View>

      <ScrollView 
        style={styles.scrollArea}
        contentContainerStyle={[
          styles.scrollContainer,
          { paddingBottom: insets.bottom + 70 }, 
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Tap-In / Tap-Out Log */}
        <View style={styles.section}>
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
    color: "white", 
    fontSize: 10,
    fontWeight: "bold",
    marginTop: 5
  }, 
  titleIcon: { 
    color: "white", 
    fontSize: 28,
    flexDirection: "row",
  },

  // Section
  section: { 
    marginTop: 0 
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
    width: "100%", // spans full width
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
});
