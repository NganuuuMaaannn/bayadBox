import React, { useEffect, useState, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import QRCode from "react-native-qrcode-svg";
import { supabase } from "@/supabase/supabaseClient"; // adjust path if needed

export default function CommuterQrCodeScreen() {
  const [rfidUID, setRfidUID] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const insets = useSafeAreaInsets();

  /** Fetch RFID UID from Supabase */
  const fetchRfid = async () => {
    try {
      setLoading(true);

      // 1. Get current user
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("User not logged in");

      // 2. Get commuter row linked to this user
      const { data: commuter, error: commuterError } = await supabase
        .from("commuters")
        .select("commuter_id")
        .eq("email", user.email)    // or eq("user_id", user.id) if that's your link
        .single();

      if (commuterError || !commuter) throw new Error("Commuter not found");

      // 3. Get RFID using commuter_id (foreign key)
      const { data: rfidData, error: rfidError } = await supabase
        .from("rfid_cards")
        .select("rfid_tag")
        .eq("commuter_id", commuter.commuter_id)
        .single();

      if (rfidError) throw rfidError;

      // 4. Save RFID to state
      setRfidUID(rfidData?.rfid_tag || null);

    } catch (err) {
      console.error("Error fetching RFID:", err);
      setRfidUID(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRfid();
  }, []);

  /* Pull-to-refresh handler */
  const onRefresh = useCallback(async () => {
    try {
      setRefreshing(true);
      await fetchRfid();
    } catch (err) {
      console.error("Refresh failed:", err);
    } finally {
      setRefreshing(false);
    }
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerText}>My RFID QR Code</Text>
      </View>

      {/* Scrollable Content */}
      <ScrollView
        contentContainerStyle={[styles.scrollContainer, { paddingBottom: insets.bottom + (insets.bottom > 0 ? 80 : 120) }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#5C2928"
            colors={["#5C2928"]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <ActivityIndicator size="large" color="#5C2928" style={{ marginTop: 50 }} />
        ) : (
          <>
            {rfidUID ? (
              <>
                <Text style={styles.instruction}>
                  Show this QR code to the IoT Camera to Tap-In / Tap-Out
                </Text>

                {/* QR Code Display */}
                <View style={styles.qrBox}>
                  <QRCode value={rfidUID} size={220} backgroundColor="white" color="#000" />
                </View>

              </>
            ) : (
              <View style={styles.noRfidContainer}>
                <Text style={styles.noRfidText}>
                  No RFID assigned to your account yet.
                </Text>
              </View>
            )}

            {/* QR Trips Info */}
            {/* <Text style={styles.qrTrips}>QR Trips Days Left: 3 of 3</Text> */}

          </>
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
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingBottom: 40,
    justifyContent: "center",
  },
  header: {
    backgroundColor: "#5C2928",
    paddingVertical: 18,
    borderRadius: 10,
    margin: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  headerText: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
  },
  instruction: {
    textAlign: "center",
    marginTop: 10,
    fontSize: 18,
    fontWeight: "500",
    color: "#000",
  },
  qrBox: {
    width: 250,
    height: 250,
    alignSelf: "center",
    marginVertical: 25,
    borderWidth: 2,
    borderColor: "#5C2928",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  uidText: {
    textAlign: "center",
    fontSize: 14,
    color: "#000",
    fontWeight: "500",
  },
  qrTrips: {
    textAlign: "center",
    marginVertical: 12,
    fontSize: 12,
    color: "#000",
    fontWeight: "500",
  },
  rfidButton: {
    backgroundColor: "#5C2928",
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: "center",
    width: "100%",
    marginTop: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  noRfidContainer: {
    alignItems: "center",
    marginVertical: 40,
  },
  noRfidText: {
    fontSize: 14,
    color: "#555",
    textAlign: "center",
  },
});
