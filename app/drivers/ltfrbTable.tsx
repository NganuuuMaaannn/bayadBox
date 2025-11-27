import { supabase } from "@/supabase/supabaseClient";
import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

interface FareTable {
  distance_km: string;
  regular_fare: string;
  discounted_fare: string;
}

export default function PayoutScreen() {
  const insets = useSafeAreaInsets();
  const [fareTable, setFareTable] = useState<FareTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchFareTable = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("fare_table")
      .select("*")
      .order("distance_km", { ascending: true });

    if (!error) setFareTable(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchFareTable();
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchFareTable();
    setRefreshing(false);
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Jeepney Fare Table</Text>
        </View>
        <Ionicons name="document-text-outline" style={styles.titleIcon} />
      </View>

      <ScrollView
        style={styles.scrollArea}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#5C2928"
          />
        }
        contentContainerStyle={[
          styles.scrollContainer,
          {
            paddingBottom: insets.bottom + (insets.bottom > 0 ? 80 : 120),
            flexGrow: 1,
            justifyContent: loading ? "center" : "flex-start",
          },
        ]}
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#5C2928" />
          </View>
        ) : (
          <View style={styles.card}>
            <View style={styles.tableHeader}>
              <Text style={styles.tableHeaderText}>KM</Text>
              <Text style={styles.tableHeaderText}>Regular</Text>
              <Text style={styles.tableHeaderText}>Discount</Text>
            </View>

            {fareTable.map((row, index) => {
              const regular = parseFloat(row.regular_fare).toFixed(2);
              const discount = parseFloat(row.discounted_fare).toFixed(2);
              return (
                <View
                  key={row.distance_km}
                  style={[
                    styles.tableRow,
                    index % 2 === 0 && { backgroundColor: "#FAFAFA" },
                  ]}
                >
                  <Text style={styles.tableCell}>{row.distance_km}</Text>
                  <Text style={styles.tableCell}>{regular}</Text>
                  <Text style={styles.tableCell}>{discount}</Text>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F2F4F8",
  },

  header: {
    backgroundColor: "#5C2928",
    padding: 20,
    borderRadius: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    margin: 16,
  },

  titleIcon: { color: "#fff", fontSize: 26 },
  headerTitle: { color: "#fff", fontSize: 20, fontWeight: "bold" },

  scrollArea: { flex: 1 },
  scrollContainer: { paddingBottom: 16 },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 300,
  },

  card: {
    backgroundColor: "#fff",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginTop: 0,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    margin: 16,
  },

  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#EFEFEF",
    paddingVertical: 8,
    borderRadius: 6,
    marginBottom: 6,
  },
  tableHeaderText: {
    flex: 1,
    fontWeight: "bold",
    fontSize: 14,
    textAlign: "center",
  },
  tableCell: {
    flex: 1,
    textAlign: "center",
    fontSize: 15,
    paddingVertical: 8,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderColor: "#EEE",
  },
});
