import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Modal,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/supabase/supabaseClient";
import { useRouter } from "expo-router";

type Payout = {
  payout_id: string;
  amount: number;
  status: string;
  created_at: string;
};

export default function PayoutScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [balance, setBalance] = useState(0);
  const [amount, setAmount] = useState("");
  const [payouts, setPayouts] = useState<Payout[]>([]);

  // modal + pin states
  const [pinModalVisible, setPinModalVisible] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [loadingRequest, setLoadingRequest] = useState(false);

  const loadData = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    // get driver balance
    const { data: driver } = await supabase
      .from("drivers")
      .select("profit")
      .eq("driver_id", user.id)
      .single();

    if (driver) setBalance(driver.profit);

    // get payout history
    const { data: payoutData } = await supabase
      .from("driver_payouts")
      .select("*")
      .eq("driver_id", user.id)
      .order("created_at", { ascending: false });

    if (payoutData) setPayouts(payoutData);
  };

  useEffect(() => {
    loadData();

    const channel = supabase
      .channel("driver-payouts")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "driver_payouts",
        },
        (payload) => {
          console.log("Realtime payout update:", payload);
          loadData();
        }
      )
      .subscribe();

    const interval = setInterval(() => {
      loadData();
    }, 3000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, []);

  // ✅ PIN check
  const verifyPin = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;

    const { data: driver } = await supabase
      .from("drivers")
      .select("pin")
      .eq("driver_id", user.id)
      .single();

    if (!driver || driver.pin !== pinInput) {
      Alert.alert("Invalid PIN", "The PIN you entered is incorrect.");
      return false;
    }

    return true;
  };

  // ✅ Withdraw handler
  const handleWithdraw = async () => {
    if (!amount) {
      Alert.alert("Error", "Please enter an amount");
      return;
    }
    const amt = parseFloat(amount);
    if (amt <= 0) {
      Alert.alert("Error", "Amount must be greater than 0");
      return;
    }
    if (amt > balance) {
      Alert.alert("Error", "Insufficient balance");
      return;
    }

    // Show PIN modal
    setPinModalVisible(true);
  };

  // ✅ Confirm payout after PIN
  const confirmPayout = async () => {
    setLoadingRequest(true);

    const pinOk = await verifyPin();
    if (!pinOk) {
      setLoadingRequest(false);
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoadingRequest(false);
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke("payout", {
        body: { driver_id: user.id, amount: parseFloat(amount) },
      });

      if (error || !data) {
        console.error("Payout error:", error || data);
        Alert.alert("Error", "❌ Payout failed. Please contact support.");
      } else {
        Alert.alert("✅ Success", "Payout request sent!");
        setAmount("");
        setPinInput("");
        setPinModalVisible(false);
      }
    } catch (err) {
      console.error("Edge function error:", err);
      Alert.alert("Error", "Could not send payout request");
    }

    setLoadingRequest(false);
    loadData();
  };

  return (
    <SafeAreaView style={[styles.safeArea, { paddingBottom: insets.bottom + (insets.bottom > 0 ? 80 : 120) }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerText}>Driver Payout</Text>
        <Ionicons style={styles.titleIcon} name="cash" />
      </View>

      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Current Balance */}
        <Text style={styles.label}>Current Profit Balance</Text>
        <Text style={styles.balance}>₱ {balance.toFixed(2)}</Text>

        {/* Withdraw Input */}
        <Text style={[styles.label, { marginTop: 20 }]}>Withdraw Amount</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter amount"
          placeholderTextColor="#888"
          keyboardType="numeric"
          value={amount}
          onChangeText={setAmount}
        />

        {/* Withdraw Button */}
        <TouchableOpacity
          style={[styles.withdrawButton, loadingRequest && { backgroundColor: "#aaa" }]}
          onPress={handleWithdraw}
          disabled={loadingRequest}
        >
          <Text style={styles.withdrawButtonText}>
            {loadingRequest ? "Processing..." : "Request Payout"}
          </Text>
        </TouchableOpacity>

        {/* Divider */}
        <View style={styles.divider} />

        {/* Payout History */}
        <Text style={styles.label}>Payout History</Text>
        {payouts.length > 0 ? (
          payouts.map((p) => (
            <View key={p.payout_id} style={styles.payoutCard}>
              <View style={styles.row}>
                <View style={{ flexDirection: "column" }}>
                  <Text style={styles.historyAmount}>₱ {p.amount.toFixed(2)}</Text>
                  <Text style={styles.date}>
                    {new Date(p.created_at).toLocaleString()}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.status,
                    p.status === "success"
                      ? styles.success
                      : p.status === "failed"
                      ? styles.failed
                      : styles.pending,
                  ]}
                >
                  {p.status.toUpperCase()}
                </Text>
              </View>
            </View>
          ))
        ) : (
          <Text style={{ textAlign: "center", color: "#555", marginTop: 10 }}>
            No payouts yet
          </Text>
        )}
      </ScrollView>

      {/* PIN Modal */}
      <Modal visible={pinModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Enter 4-digit PIN</Text>
            <TextInput
              style={styles.pinInput}
              placeholder="••••"
              placeholderTextColor="#888"
              secureTextEntry
              maxLength={4}
              keyboardType="numeric"
              value={pinInput}
              onChangeText={setPinInput}
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: "#aaa" }]}
                onPress={() => setPinModalVisible(false)}
                disabled={loadingRequest}
              >
                <Text style={styles.modalBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: "#5C2928" }]}
                onPress={confirmPayout}
                disabled={loadingRequest}
              >
                <Text style={[styles.modalBtnText, { color: "#fff" }]}>
                  {loadingRequest ? "Checking..." : "Confirm"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F2F4F8" },
  header: {
    backgroundColor: "#5C2928",
    padding: 20,
    borderRadius: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    margin: 16,
  },
  backButton: { marginRight: 10 },
  headerText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
    flex: 1,
    textAlign: "center",
  },
  titleIcon: { color: "white", fontSize: 28 },
  container: { flex: 1, padding: 20 },
  label: { fontSize: 14, fontWeight: "bold", marginBottom: 5, color: "#333" },
  balance: { fontSize: 34, fontWeight: "bold", color: "#000" },
  input: {
    width: "100%",
    height: 50,
    backgroundColor: "#fff",
    borderRadius: 8,
    paddingHorizontal: 15,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#ccc",
  },
  withdrawButton: {
    backgroundColor: "#5C2928",
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: "center",
    width: "100%",
    marginTop: 10,
  },
  withdrawButtonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  divider: { height: 1, backgroundColor: "#ccc", marginVertical: 20 },
  payoutCard: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 15,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  historyAmount: { fontSize: 16, fontWeight: "bold" },
  status: { fontWeight: "bold", fontSize: 14, textAlign: "center" },
  success: { color: "green" },
  failed: { color: "red" },
  pending: { color: "orange" },
  date: { fontSize: 12, color: "#555", marginTop: 5 },

  // modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: "#fff",
    padding: 20,
    borderRadius: 10,
    width: "80%",
    alignItems: "center",
  },
  modalTitle: { fontSize: 18, fontWeight: "bold", marginBottom: 15 },
  pinInput: {
    width: "60%",
    height: 50,
    backgroundColor: "#f2f2f2",
    borderRadius: 8,
    textAlign: "center",
    fontSize: 22,
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
  },
  modalBtn: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
    marginHorizontal: 5,
  },
  modalBtnText: { fontWeight: "bold", fontSize: 16 },
});
