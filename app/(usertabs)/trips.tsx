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

const tripHistory: HistoryItem[] = [
  { id: "1", date: "April 30, 2025", description: "Cabantian to Gmall Bajada", amount: "- 30.00" },
  { id: "2", date: "April 29, 2025", description: "Acacia to Cabantian", amount: "- 25.00" },
  { id: "3", date: "April 28, 2025", description: "Cabantian to Gmall Bajada", amount: "- 30.00" },
  { id: "4", date: "April 27, 2025", description: "Acacia to Cabantian", amount: "- 25.00" },
  { id: "5", date: "April 26, 2025", description: "Cabantian to Gmall Bajada", amount: "- 30.00" },
  { id: "6", date: "April 25, 2025", description: "Acacia to Cabantian", amount: "- 25.00" },
  { id: "7", date: "April 24, 2025", description: "Cabantian to Gmall Bajada", amount: "- 30.00" },
  { id: "8", date: "April 23, 2025", description: "Acacia to Cabantian", amount: "- 25.00" },
  { id: "9", date: "April 22, 2025", description: "Cabantian to Gmall Bajada", amount: "- 30.00" },
  { id: "10", date: "April 21, 2025", description: "Acacia to Cabantian", amount: "- 25.00" },
];

export default function TopupScreen() {
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.headerCard}>
          <View>
            <Text style={styles.titleText}>Trip History</Text>
            <Text style={styles.titleTextdate}>As of April 10, 2025</Text>
          </View>
          <Ionicons name="map" style={styles.titleIcon}/>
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
          {tripHistory.map((item) => (
            <View key={item.id}>
              <Text style={styles.historyDate}>{item.date}</Text>
              <View style={styles.historyCard}>
                <View style={styles.historyBottomRow}>
                  <View style={styles.locationDescrip}>
                    <Ionicons name="location" style={styles.locationIcon}/>
                    <Text style={styles.historyDesc}>{item.description}</Text>
                  </View>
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
  locationDescrip: {
    flexDirection: "row",
    alignItems: 'center',
  },
  locationIcon:{
    color: "#5C2928",
    fontSize: 20,
  },
  historyDesc: {
    fontSize: 16,
    fontWeight: 'bold',
    color: "#000",
    textAlign: 'left',
    marginLeft: 5
  },
  historyAmount: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FF0000",
  },
});
