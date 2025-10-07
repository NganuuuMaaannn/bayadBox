import { Ionicons } from "@expo/vector-icons";
import React, { useState, useEffect, useCallback } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@/supabase/supabaseClient";
import { useRouter } from "expo-router";

type HistoryItem = {
  id: string;
  date: string;
  description: string;
  amount: string;
};

export default function TopupScreen() {
  const [groupedHistory, setGroupedHistory] = useState<Record<string, HistoryItem[]>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const insets = useSafeAreaInsets();
  const today: Date = new Date();
  const router = useRouter();

  /** 🔹 Fetch Top-Up Transactions */
  const loadTopUps = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("topup_transactions")
        .select("topup_id, created_at, method, amount")
        .eq("commuter_id", user.id)
        .order("created_at", { ascending: false });

      if (error) {
        console.error(error);
        setGroupedHistory({});
      } else {
        const history = data.map((t) => ({
          id: t.topup_id,
          date: new Date(t.created_at).toLocaleDateString(),
          description: t.method,
          amount: `+ ₱${Number(t.amount).toFixed(2)}`,
        }));

        const grouped: Record<string, HistoryItem[]> = {};
        history.forEach((item) => {
          if (!grouped[item.date]) grouped[item.date] = [];
          grouped[item.date].push(item);
        });

        setGroupedHistory(grouped);
      }
    } catch (err) {
      console.error("❌ Error loading top-ups:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTopUps();
  }, []);

  /** 🔁 Pull-to-refresh handler */
  const onRefresh = useCallback(async () => {
    try {
      setRefreshing(true);
      await loadTopUps();
    } finally {
      setRefreshing(false);
    }
  }, []);

  const hasHistory = Object.keys(groupedHistory).length > 0;

  /** 🔘 Handle Top-Up Button */
  const handleTopUpNow = () => {
    router.push("/users/topupscreen"); // change this path to your real top-up route
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.headerCard}>
        <View>
          <Text style={styles.titleText}>Top-Up History</Text>
          <Text style={styles.titleTextdate}>
            As of{" "}
            {today.toLocaleDateString("default", {
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </Text>
        </View>
        <Ionicons style={styles.titleIcon} name="card" />
      </View>

      {/* Scrollable Content */}
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[
          styles.scrollContainer,
          { paddingBottom: insets.bottom + (insets.bottom > 0 ? 80 : 120), flexGrow: 1 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#5C2928" colors={["#5C2928"]} />
        }
      >
        <View style={styles.section}>
          {loading ? (
            <View style={styles.emptyContainer}>
              <ActivityIndicator size="large" color="#5C2928" />
              <Text style={styles.emptyText}>Loading Top-Ups...</Text>
            </View>
          ) : hasHistory ? (
            Object.keys(groupedHistory).map((date) => (
              <View key={date}>
                <Text style={styles.historyDate}>{date}</Text>
                {groupedHistory[date].map((item) => (
                  <View key={item.id} style={styles.historyCard}>
                    <View style={styles.historyBottomRow}>
                      <Text style={styles.historyDesc}>{item.description.toUpperCase()}</Text>
                      <Text style={styles.historyAmount}>{item.amount}</Text>
                    </View>
                  </View>
                ))}
              </View>
            ))
          ) : (
            // ✅ Empty State (No Top-Up)
            <View style={styles.emptyContainer}>
              <Ionicons name="cash-outline" size={70} color="#5C2928" />
              <Text style={styles.emptyTitle}>No Top-Up Made Yet</Text>
              <Text style={styles.emptyText}>
                Your top-up transactions will appear here once you’ve added funds.
              </Text>

              {/* 🔘 Top-Up Now Button */}
              <TouchableOpacity style={styles.topUpButton} onPress={handleTopUpNow}>
                <Text style={styles.topUpButtonText}>Top-Up Now</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** 🎨 Styles */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F2F4F8",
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
    fontWeight: "bold",
  },
  titleTextdate: {
    color: "white",
    fontSize: 10,
    fontWeight: "bold",
    marginTop: 10,
  },
  titleIcon: {
    color: "white",
    fontSize: 28,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContainer: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  section: {
    marginTop: 5,
    flexGrow: 1,
  },
  historyCard: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 3,
  },
  historyDate: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#000",
    marginBottom: 6,
  },
  historyBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  historyDesc: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#222",
  },
  historyAmount: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#008000",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
    marginTop: 80,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#5C2928",
    marginTop: 12,
  },
  emptyText: {
    fontSize: 14,
    textAlign: "center",
    color: "#555",
    marginTop: 6,
    lineHeight: 20,
  },
  topUpButton: {
    marginTop: 20,
    backgroundColor: "#5C2928",
    paddingVertical: 14,
    paddingHorizontal: 40,
    borderRadius: 30,
    elevation: 3,
  },
  topUpButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
});
