import { Ionicons } from "@expo/vector-icons";
import React, { useState, useEffect } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@/supabase/supabaseClient";

type HistoryItem = {
  id: string;
  date: string;
  description: string;
  amount: string;
};

export default function TopupScreen() {
  const [groupedHistory, setGroupedHistory] = useState<
    Record<string, HistoryItem[]>
  >({});
  const insets = useSafeAreaInsets();
  const today: Date = new Date();

  useEffect(() => {
    const loadTopUps = async () => {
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
      } else {
        const history = data.map((t) => ({
          id: t.topup_id,
          date: new Date(t.created_at).toLocaleDateString(),
          description: t.method,
          amount: `+ ₱${Number(t.amount).toFixed(2)}`,
        }));

        const grouped: Record<string, HistoryItem[]> = {};
        history.forEach((item) => {
          if (!grouped[item.date]) {
            grouped[item.date] = [];
          }
          grouped[item.date].push(item);
        });

        setGroupedHistory(grouped);
      }
    };

    loadTopUps();
  }, []);

  return (
    <SafeAreaView style={styles.container}>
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

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[
          styles.scrollContainer,
          { paddingBottom: insets.bottom + 70 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.section}>
          {Object.keys(groupedHistory).map((date) => (
            <View key={date}>
              <Text style={styles.historyDate}>{date}</Text>
              {groupedHistory[date].map((item) => (
                <View key={item.id} style={styles.historyCard}>
                  <View style={styles.historyBottomRow}>
                    <Text style={styles.historyDesc}>
                      {item.description.toUpperCase()}
                    </Text>
                    <Text style={styles.historyAmount}>{item.amount}</Text>
                  </View>
                </View>
              ))}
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
    marginTop: 5,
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
    marginTop: 12,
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
});
