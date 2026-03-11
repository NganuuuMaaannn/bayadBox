import { MaterialIcons } from "@expo/vector-icons";
import React, { useEffect, useState, useCallback } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@/supabase/supabaseClient";

export default function DriverSummary() {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dailyFares, setDailyFares] = useState<Record<string, { totalFare: number }>>({});
  const [monthlyIncome, setMonthlyIncome] = useState<Record<string, number>>({});

  const fetchSummary = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: tripData, error } = await supabase
        .from("trips")
        .select("*")
        .eq("driver_id", user.id)
        .order("created_at", { ascending: false });

      if (error || !tripData) return;

      // --- Group by day ---
      const groupedDaily: Record<string, { totalFare: number }> = {};
      // --- Group by month ---
      const groupedMonthly: Record<string, number> = {};

      for (const trip of tripData) {
        const dateObj = new Date(trip.created_at);
        const dateKey = dateObj.toLocaleDateString();
        const monthKey = `${dateObj.getFullYear()}-${(dateObj.getMonth() + 1)
          .toString()
          .padStart(2, "0")}`; // e.g. "2025-11"

        // Daily grouping
        if (!groupedDaily[dateKey]) groupedDaily[dateKey] = { totalFare: 0 };
        if (trip.status === "completed" && trip.fare_amount) {
          groupedDaily[dateKey].totalFare += trip.fare_amount;
        }

        // Monthly grouping
        if (!groupedMonthly[monthKey]) groupedMonthly[monthKey] = 0;
        if (trip.status === "completed" && trip.fare_amount) {
          groupedMonthly[monthKey] += trip.fare_amount;
        }
      }

      setDailyFares(groupedDaily);
      setMonthlyIncome(groupedMonthly);
    } catch (err) {
      console.error("Error fetching summary:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchSummary();
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Summary</Text>
          <Text style={styles.subHeader}>Completed Fares</Text>
        </View>
        <MaterialIcons style={styles.titleIcon} name="summarize" />
      </View>

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[
          styles.scrollContainer, { paddingBottom: insets.bottom + (insets.bottom > 0 ? 80 : 120) }
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#5C2928"
            colors={["#5C2928"]}
          />
        }
      >
        {loading ? (
          <ActivityIndicator color="#5C2928" />
        ) : (
          <>
            {/* Daily Summary */}
            <Text style={styles.sectionTitle}>Daily Income</Text>
            {Object.keys(dailyFares).length === 0 ? (
              <Text style={styles.emptyText}>No completed fares yet.</Text>
            ) : (
              Object.entries(dailyFares).map(([date, data]) => (
                <View key={date} style={styles.summaryCard}>
                  <Text style={styles.summaryLabel}>Date: {date}</Text>
                  <Text style={styles.summaryFare}>PHP {data.totalFare.toFixed(2)}</Text>
                </View>
              ))
            )}

            {/* Monthly Summary */}
            <Text style={styles.sectionTitle}>Monthly Income</Text>
            {Object.keys(monthlyIncome).length === 0 ? (
              <Text style={styles.emptyText}>No monthly income yet.</Text>
            ) : (
              Object.entries(monthlyIncome).map(([month, total]) => (
                <View key={month} style={styles.summaryCard}>
                  <Text style={styles.summaryLabel}>Month: {month}</Text>
                  <Text style={styles.summaryFare}>PHP {total.toFixed(2)}</Text>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F2F4F8" },
  scrollArea: { flex: 1},
  scrollContainer: { paddingHorizontal: 16, paddingBottom: 20 },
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
  sectionTitle: { fontSize: 16, fontWeight: "bold", marginVertical: 10, color: "#5C2928" },
  summaryCard: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 16,
    elevation: 3,
    marginBottom: 12,
  },
  summaryLabel: { fontSize: 12, fontWeight: "bold", color: "#000", marginBottom: 6 },
  summaryFare: { fontSize: 18, fontWeight: "bold", color: "#000" },
  emptyText: { textAlign: "center", color: "#5C2928", marginVertical: 10 },
});
