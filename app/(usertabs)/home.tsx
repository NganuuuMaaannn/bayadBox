import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "expo-router";
import { useFocusEffect } from "expo-router";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, RefreshControl } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@/supabase/supabaseClient";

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

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [topUpHistory, setTopUpHistory] = useState<HistoryItem[]>([]);
  const [balance, setBalance] = useState<number>(0);
  const [refreshing, setRefreshing] = useState(false);

  const loadTopUps = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: commuter, error: commuterError } = await supabase
      .from("commuters")
      .select("balance")
      .eq("commuter_id", user.id)
      .single();

    if (!commuterError && commuter) {
      setBalance(commuter.balance);
    }

    const { data, error } = await supabase
      .from("topup_transactions")
      .select("topup_id, created_at, method, amount")
      .eq("commuter_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5);

    if (error) {
      console.error("Error loading top-ups:", error);
    } else if (data) {
      setTopUpHistory(
        data.map((t) => ({
          id: t.topup_id,
          date: new Date(t.created_at).toLocaleDateString(),
          description: t.method,
          amount: `₱ ${Number(t.amount).toFixed(2)}`,
        }))
      );
    }
  };

  useEffect(() => {
    loadTopUps();
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadTopUps();
    }, [loadTopUps])
  );

  const onRefresh = useCallback(async () => {
    try {
      setRefreshing(true);
      await loadTopUps();
    } finally {
      setRefreshing(false);
    }
  }, []);

  const handleTopup = () => {
    router.replace("/(usertabs)/topup");
  };

  const handleTrip = () => {
    router.replace("/(usertabs)/trips");
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.balanceCard}>
        <View>
          <Text style={styles.balanceLabel}>RFID BALANCE</Text>
          <Text style={styles.balanceAmount}>₱ {balance.toFixed(2)}</Text>
        </View>
        <TouchableOpacity style={styles.topUpButton} onPress={() => router.push("/users/topupscreen")}>
          <Ionicons name="add" size={20} color="#5C2928" />
          <Text style={styles.topUpText}>Top Up</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[styles.scrollContainer, { paddingBottom: insets.bottom + (insets.bottom > 0 ? 80 : 120) }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#5C2928" colors={["#5C2928"]} />
        }
      >
        {/* Top-Up History */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.topUpTitle}>TOP-UP HISTORY</Text>
            <TouchableOpacity onPress={handleTopup}>
              <Text style={styles.topUpSeeAll}>SEE ALL</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.card}>
            {topUpHistory.length > 0 ? (
              topUpHistory.map((item) => (
                <View key={item.id} style={styles.historyRow}>
                  <Text style={styles.historyDate}>{item.date}</Text>
                  <View style={styles.historyBottomRow}>
                    <Text style={styles.historyDesc}>{item.description.toUpperCase()}</Text>
                    <Text style={styles.topupHistoryAmount}>{item.amount}</Text>
                  </View>
                </View>
              ))
            ) : (
              <Text style={{ textAlign: "center", color: "#555" }}>No top-up history yet</Text>
            )}
          </View>
        </View>

        {/* Trip History (still hardcoded) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.tripTitle}>TRIP HISTORY</Text>
            <TouchableOpacity onPress={handleTrip}>
              <Text style={styles.tripSeeAll}>SEE ALL</Text>
            </TouchableOpacity>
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
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F2F4F8" },
  balanceCard: {
    backgroundColor: "#5C2928",
    padding: 20,
    borderRadius: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    margin: 16,
  },
  balanceLabel: { color: "white", fontSize: 14 },
  balanceAmount: { color: "white", fontSize: 28, fontWeight: "bold" },
  topUpButton: {
    backgroundColor: "white",
    paddingHorizontal: 30,
    paddingVertical: 10,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
  },
  topUpText: { color: "#5C2928", fontWeight: "bold", marginLeft: 5 },
  scrollArea: { flex: 1 },
  scrollContainer: { paddingHorizontal: 16, paddingBottom: 20 },
  section: { marginTop: 0 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  topUpTitle: { fontSize: 16, fontWeight: "bold" },
  tripTitle: { fontSize: 16, fontWeight: "bold", marginTop: 20 },
  topUpSeeAll: { color: "#5C2928", fontWeight: "bold", fontSize: 16 },
  tripSeeAll: { color: "#5C2928", fontWeight: "bold", fontSize: 16, marginTop: 20 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 15,
    shadowOpacity: 0.2,
    shadowRadius: 0.3,
    elevation: 8,
  },
  historyRow: { marginBottom: 12 },
  historyBottomRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  historyDate: { fontSize: 12, color: "#555", marginBottom: 2 },
  historyDesc: { fontSize: 16, fontWeight: "bold", flex: 1 },
  tripHistoryAmount: { fontWeight: "bold", fontSize: 16, marginLeft: 8, color: "#FF0000" },
  topupHistoryAmount: { fontWeight: "bold", fontSize: 16, marginLeft: 8, color: "#008000" },
});
