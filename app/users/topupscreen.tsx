import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/supabase/supabaseClient";
import * as Linking from "expo-linking";


export default function TopUpScreen() {
  const [balance, setBalance] = useState(0);
  const [amount, setAmount] = useState("");
  const [selectedMethod, setSelectedMethod] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

  const quickAmounts = [50, 100, 200, 500];

  const handleQuickSelect = (value: number) => {
    setAmount(value.toString());
  };

  useEffect(() => {
    const loadBalance = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error } = await supabase
        .from("commuters")
        .select("balance")
        .eq("commuter_id", user.id)
        .single();
      if (!error) setBalance(data.balance);
    };
    loadBalance();
  }, []);  

  const handlePay = async () => {
    if (!amount || !selectedMethod) {
      alert("Please enter an amount and select a payment method.");
      return;
    }
  
    try {
      const { data: { user } } = await supabase.auth.getUser();
  
      const res = await fetch(
        "https://ukbwksiqzueclsvsqfiu.supabase.co/functions/v1/create-checkout",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: parseFloat(amount),
            method: selectedMethod,
            commuter_id: user?.id,
          }),
        }
      );
  
      const data = await res.json();
      if (data.checkout_url) {
        Linking.openURL(data.checkout_url);
      } else {
        console.log("Check out log: ", data)
        alert("Failed to create checkout");
      }
    } catch (err) {
      console.error(err);
      alert("Error processing payment");
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerText}>Load RFID Balance</Text>
        <Ionicons style={styles.titleIcon} name="card" />
      </View>

      <View style={styles.container}>
        {/* Current Balance */}
        <Text style={styles.label}>Current RFID Balance</Text>
        <Text style={styles.balance}>₱ {balance.toFixed(2)}</Text>
        

        {/* Enter Top-Up Amount */}
        <Text style={[styles.label, { marginTop: 20 }]}>ENTER TOP-UP AMOUNT</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter amount here"
          placeholderTextColor="#888"
          keyboardType="numeric"
          value={amount}
          onChangeText={setAmount}
        />

        {/* Quick Select Amounts */}
        <View style={styles.quickButtonsContainer}>
          {quickAmounts.map((val) => (
            <TouchableOpacity
              key={val}
              style={styles.quickButton}
              onPress={() => handleQuickSelect(val)}
            >
              <Text style={styles.quickButtonText}>₱{val}.00</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Payment Method */}
        <Text style={[styles.label, { marginTop: 20 }]}>PAYMENT METHOD</Text>
        <TouchableOpacity
          style={styles.paymentMethod}
          onPress={() =>
            setSelectedMethod(selectedMethod === "gcash" ? null : "gcash")
          }
        >
          <View style={styles.radioCircle}>
            {selectedMethod === "gcash" && <View style={styles.radioCheck} />}
          </View>
          <Image
            source={require("@/assets/images/gcash.png")}
            style={styles.gcashLogo}
          />
          <Text style={styles.paymentText}>GCash</Text>
        </TouchableOpacity>

        {/* Divider */}
        <View style={styles.divider} />

        {/* Pay Button */}
        <TouchableOpacity style={styles.payButton} onPress={handlePay}>
          <Text style={styles.payButtonText}>Pay with GCash</Text>
        </TouchableOpacity>
      </View>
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
    headerText: {
        color: "#fff",
        fontSize: 18,
        fontWeight: "bold",
    },
    container: {
        flex: 1,
        padding: 20,
    },
    label: {
        fontSize: 14,
        fontWeight: "bold",
        marginBottom: 5,
        color: "#333",
    },
    titleIcon: { 
      color: "white", 
      fontSize: 28,
      flexDirection: "row",
    },
    balance: {
        fontSize: 34,
        fontWeight: "bold",
        color: "#000",
    },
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
    quickButtonsContainer: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
    },
    quickButton: {
        width: "24%",
        backgroundColor: "#fff",
        borderWidth: 1,
        borderColor: "#ccc",
        borderRadius: 8,
        paddingVertical: 12,
        marginBottom: 10,
        alignItems: "center",
    },
    quickButtonText: {
        fontWeight: "bold",
        fontSize: 16,
    },
    paymentMethod: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#fff",
        borderRadius: 8,
        padding: 15,
        marginTop: 10,
        borderWidth: 1,
        borderColor: "#ccc",
    },
    paymentMethodSelected: {
      borderColor: "#0d6efd",
    },

    gcashLogo: {
        width: 30,
        height: 30,
        resizeMode: "contain",
        marginRight: 10,
    },
    radioCircle: {
      height: 20,
      width: 20,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: "#007CFF",
      alignItems: "center",
      justifyContent: "center",
      marginRight: 10,
    },

    radioCheck: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: "#007CFF",
    },
    paymentText: {
        fontSize: 16,
        fontWeight: "600",
    },
    divider: {
        height: 1,
        backgroundColor: "#ccc",
        marginVertical: 20,
    },
    payButton: {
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
    payButtonText: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "600",
    },
});
