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
import { useRouter } from "expo-router";
import { WebView } from "react-native-webview"; 

export default function TopUpScreen() {
  const [balance, setBalance] = useState(0);
  const [amount, setAmount] = useState("");
  const [selectedMethod, setSelectedMethod] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null); 
  const [showWebView, setShowWebView] = useState(false);
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const quickAmounts = [50, 100, 200, 500];

  const handleQuickSelect = (value: number) => {
    setAmount(value.toString());
  };

  /** 🧾 Load current balance */
  useEffect(() => {
    const loadBalance = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error } = await supabase
        .from("commuters")
        .select("balance")
        .eq("commuter_id", user.id)
        .single();
      if (!error && data) setBalance(data.balance);
    };
    loadBalance();
  }, []);

  /** 💰 Start PayMongo checkout */
  const handlePay = async () => {
    if (!amount || !selectedMethod) {
      alert("Please enter an amount and select a payment method.");
      return;
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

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
        setCheckoutUrl(data.checkout_url);
        setShowWebView(true);
      } else {
        console.log("Check out log:", data);
        alert("Failed to create checkout");
      }
    } catch (err) {
      console.error(err);
      alert("Error processing payment");
    }
  };

  /** 🌐 Detect payment success or failure */
  const handleNavChange = (event: any) => {
    const url = event.url;
    if (url.includes("success")) {
      console.log("✅ Payment successful!");
      setShowWebView(false);
      setCheckoutUrl(null);

      setTimeout(async () => {
        try {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (!user) return;
    
          const { data, error } = await supabase
            .from("commuters")
            .select("balance")
            .eq("commuter_id", user.id)
            .single();
    
          if (!error && data) {
            setBalance(data.balance);
            console.log("🔁 Updated balance:", data.balance);
            alert(`Payment successful! New balance: ₱${data.balance.toFixed(2)}`);
          }
        } catch (err) {
          console.error("❌ Error reloading balance:", err);
        }
      }, 2000);

    } else if (url.includes("failed")) {
      console.log("❌ Payment failed!");
      setShowWebView(false);
      setCheckoutUrl(null);
      alert("Payment failed. Please try again.");
    }
  };

  /** 🖥️ If WebView is open, render only that */
  if (showWebView && checkoutUrl) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <WebView
          source={{ uri: checkoutUrl }}
          onNavigationStateChange={handleNavChange}
          startInLoadingState
        />
      </SafeAreaView>
    );
  }

  /** 💳 Main UI */
  return (
    <SafeAreaView style={[styles.safeArea, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerText}>Load RFID Balance</Text>
        <Ionicons style={styles.titleIcon} name="card" />
      </View>

      <View style={styles.container}>
        <Text style={styles.label}>Current RFID Balance</Text>
        <Text style={styles.balance}>₱ {balance.toFixed(2)}</Text>

        <Text style={[styles.label, { marginTop: 20 }]}>ENTER TOP-UP AMOUNT</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter amount here"
          placeholderTextColor="#888"
          keyboardType="numeric"
          value={amount}
          onChangeText={setAmount}
        />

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

        <View style={styles.divider} />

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
  backButton: {
    marginRight: 10,
  },
  headerText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
    flex: 1,
    textAlign: "center", // ✅ keeps title centered
  },
  titleIcon: {
    color: "white",
    fontSize: 28,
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
