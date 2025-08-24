import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type HistoryItem = {
  id: string;
  date: string;
  description: string;
  amount: string;
};

const tripHistory: HistoryItem[] = [
  { id: "1", date: "April 10, 2025", description: "Cabantian to Gmall Bajada", amount: "₱ 30.00" },
  { id: "2", date: "April 10, 2025", description: "Acacia to Cabantian", amount: "₱ 20.00" },
  { id: "3", date: "April 11, 2025", description: "Cabantian to Gmall Bajada", amount: "₱ 30.00" },
  { id: "4", date: "April 11, 2025", description: "Acacia to Cabantian", amount: "₱ 20.00" },
];

const topUpHistory: HistoryItem[] = [
  { id: "1", date: "May 4, 2025", description: "7 - Eleven Cabantian", amount: "₱ 100.00" },
  { id: "2", date: "May 25, 2025", description: "7 - Eleven Cabantian", amount: "₱ 100.00" },
  { id: "3", date: "April 1, 2025", description: "7 - Eleven Cabantian", amount: "₱ 50.00" },
  { id: "4", date: "April 8, 2025", description: "7 - Eleven Cabantian", amount: "₱ 100.00" },
];

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.container}>
      {/* Fixed RFID Balance Card */}
      <View style={styles.balanceCard}>
        <View>
          <Text style={styles.balanceLabel}>RFID BALANCE</Text>
          <Text style={styles.balanceAmount}>₱ 100.00</Text>
        </View>
        <TouchableOpacity style={styles.topUpButton}>
          <Ionicons name="add" size={20} color="#5D0A0A" />
          <Text style={styles.topUpText}>Top Up</Text>
        </TouchableOpacity>
      </View>

      {/* Scrollable Content */}
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Trip History */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>TRIP HISTORY</Text>
            <Text style={styles.seeAll}>SEE ALL</Text>
          </View>
          <View style={styles.card}>
            {tripHistory.map((item) => (
              <View key={item.id} style={styles.historyRow}>
                <Text style={styles.historyDate}>{item.date}</Text>
                <View style={styles.historyBottomRow}>
                  <Text style={styles.historyDesc}>{item.description}</Text>
                  <Text style={styles.tripHistoryAmount}>{item.amount}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Top-Up History */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>TOP-UP HISTORY</Text>
            <Text style={styles.seeAll}>SEE ALL</Text>
          </View>
          <View style={styles.card}>
            {topUpHistory.map((item) => (
              <View key={item.id} style={styles.historyRow}>
                <Text style={styles.historyDate}>{item.date}</Text>
                <View style={styles.historyBottomRow}>
                  <Text style={styles.historyDesc}>{item.description}</Text>
                  <Text style={styles.topupHistoryAmount}>{item.amount}</Text>
                </View>
              </View>
            ))}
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
  balanceCard: {
    backgroundColor: "#6E1E1E",
    padding: 20,
    borderRadius: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    margin: 16,
  },
  balanceLabel: { 
    color: "white", 
    fontSize: 14 
  },
  balanceAmount: { 
    color: "white", 
    fontSize: 28, 
    fontWeight: "bold" 
  },
  topUpButton: {
    backgroundColor: "white",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
  },
  topUpText: { 
    color: "#5D0A0A", 
    fontWeight: "bold", 
    marginLeft: 5 
  },
  scrollArea: {
    flex: 1,
  },
  scrollContainer: { 
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  section: {
    marginTop: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "bold",
  },
  seeAll: {
    color: "#5D0A0A",
    fontWeight: "bold",
    fontSize: 16,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 20,
    shadowOpacity: 0.2,
    shadowRadius: 0.3,
    elevation: 8,
  },
  historyRow: {
    marginBottom: 12,
  },
  historyBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  historyDate: {
    fontSize: 12,
    color: "#555",
    marginBottom: 2,
  },
  historyDesc: {
    fontSize: 16,
    fontWeight: "bold",
    flex: 1,
  },
  tripHistoryAmount: {
    fontWeight: "bold",
    fontSize: 16,
    marginLeft: 8,
    color: "#FF0000",
  },
  topupHistoryAmount: {
    fontWeight: "bold",
    fontSize: 16,
    marginLeft: 8,
    color: "#008000",
  },
});
