import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

type HistoryItem = {
  id: string;
  date: string;
  description: string;
  amount: string;
};

const topUpHistory: HistoryItem[] = [
  { id: "1", date: "April 30, 2025", description: "GCash", amount: "+ 60.00" },
  { id: "2", date: "April 28, 2025", description: "GCash", amount: "+ 25.00" },
  { id: "3", date: "April 26, 2025", description: "GCash", amount: "+ 35.00" },
  { id: "4", date: "April 24, 2025", description: "GCash", amount: "+ 10.00" },
  { id: "5", date: "April 21, 2025", description: "GCash", amount: "+ 20.00" },
  { id: "6", date: "April 19, 2025", description: "GCash", amount: "+ 40.00" },
  { id: "7", date: "April 15, 2025", description: "GCash", amount: "+ 30.00" },
  { id: "8", date: "April 11, 2025", description: "GCash", amount: "+ 100.00" },
  { id: "9", date: "April 7, 2025", description: "GCash", amount: "+ 20.00" },
  { id: "10", date: "April 3, 2025", description: "GCash", amount: "+ 50.00" },
];

export default function TopupScreen() {
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.headerCard}>
          <View>
            <Text style={styles.titleText}>Top-Up History</Text>
            <Text style={styles.titleTextdate}>As of April 10, 2025</Text>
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
        {/* Trip History Screen */}
        <View style={styles.section}>
          {topUpHistory.map((item) => (
            <View key={item.id}>
              <Text style={styles.historyDate}>{item.date}</Text>
              <View style={styles.historyCard}>
                <View style={styles.historyBottomRow}>
                  <Text style={styles.historyDesc}>{item.description}</Text>
                  <Text style={styles.historyAmount}>{item.amount}</Text>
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
  headerCard: {
    backgroundColor: "#5C2928",
    padding: 20,
    borderRadius: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    margin: 16,
  },
  titleText: { 
    color: "white", 
    fontSize: 20,
    fontWeight: "bold" 
  },
  titleTextdate: { 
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
  historyCard: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 3,
  },
  historyDate: {
    fontSize: 15,
    fontWeight: 'bold',
    color: "#000",
    marginBottom: 6,
  },
  historyBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  historyDesc: {
    fontSize: 18,
    fontWeight: 'bold',
    color: "#222",
  },
  historyAmount: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#008000",
  },
});
