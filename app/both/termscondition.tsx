import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

export default function TermsAndConditionsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerText}>Terms & Conditions</Text>
        <Ionicons style={styles.titleIcon} name="document-text-outline" />
      </View>

      {/* TERMS CONTENT */}
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={{
          paddingBottom: insets.bottom + 60,
          paddingHorizontal: 20,
          paddingTop: 10,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.detailContainer}>
          <Text style={styles.title}>Welcome to BayadBox</Text>
          <Text style={styles.paragraph}>
            These Terms & Conditions govern your use of the BayadBox application, an automated
            fare collection system for jeepneys. By creating an account or using any BayadBox
            service, you agree to comply with these terms.
          </Text>

          <Text style={styles.subtitle}>1. Use of the Service</Text>
          <Text style={styles.paragraph}>
            BayadBox provides a cashless and secure way to pay jeepney fares using RFID or QR-based
            systems. You must use the app responsibly and only for legitimate commuting transactions.
          </Text>

          <Text style={styles.subtitle}>2. Account Registration</Text>
          <Text style={styles.paragraph}>
            You are required to provide accurate and complete information during registration. You
            are responsible for maintaining the confidentiality of your account and PIN. Any
            unauthorized activity under your account should be reported immediately.
          </Text>

          <Text style={styles.subtitle}>3. Top-up and Payments</Text>
          <Text style={styles.paragraph}>
            BayadBox allows you to conveniently top up your commuter balance using
            <Text style={{ fontWeight: "600" }}> GCash </Text> as the primary payment method.
            All top-up transactions processed through GCash are final and non-refundable once confirmed.
            The BayadBox app does not store your GCash credentials — all payments are securely handled by
            authorized payment gateways. Please ensure you have sufficient GCash balance before proceeding
            with a transaction.
          </Text>
          <Text style={styles.note}>
            Note: In case of a failed GCash top-up where funds were deducted but not reflected in your BayadBox account, 
            please contact BayadBox Support or GCash Help Center with your transaction reference number.
          </Text>

          <Text style={styles.subtitle}>4. Data Privacy</Text>
          <Text style={styles.paragraph}>
            BayadBox collects commuter and transaction data solely for operational and security
            purposes. We comply with the Data Privacy Act of 2012 (RA 10173). Your data will not be
            sold or shared without your consent.
          </Text>

          <Text style={styles.subtitle}>5. Lost or Damaged RFID Cards</Text>
          <Text style={styles.paragraph}>
            If your RFID card is lost or damaged, please report it immediately via the BayadBox app
            or at any authorized kiosk. Replacement fees may apply.
          </Text>

          <Text style={styles.subtitle}>6. System Availability</Text>
          <Text style={styles.paragraph}>
            While BayadBox aims for continuous operation, maintenance or network downtime may occur.
            We are not liable for delays or failures due to circumstances beyond our control.
          </Text>

          <Text style={styles.subtitle}>7. Limitations of Liability</Text>
          <Text style={styles.paragraph}>
            BayadBox is not responsible for any indirect, incidental, or consequential damages
            resulting from your use of the app or devices, including fare miscalculations caused by
            hardware malfunction or internet connectivity issues.
          </Text>

          <Text style={styles.subtitle}>8. Updates and Modifications</Text>
          <Text style={styles.paragraph}>
            BayadBox reserves the right to update these terms as needed. Continued use of the app
            after changes constitutes acceptance of the updated terms.
          </Text>

          <Text style={styles.subtitle}>9. Contact Information</Text>
          <Text style={styles.paragraph}>
            For support or inquiries, please contact our team via the BayadBox Help Center or send
            an email to support@bayadbox.ph.
          </Text>

          <Text style={styles.footerText}>
            By using BayadBox, you agree to these Terms & Conditions.  
            Thank you for supporting a smarter, cashless commuting experience.
          </Text>
          <Text style={styles.creditsText}>
            Christian Lorrence Alparo | Sean Michael T. Doinog 
          </Text>
          <Text style={styles.creditsText2}>
            Blenchie Jean Cuadra | Jeny Mie Aguilo 
          </Text>
        </View>
      </ScrollView>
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
    fontSize: 20,
    fontWeight: "bold",
    flex: 1,
    textAlign: "center",
  },
  titleIcon: { color: "white", fontSize: 26 },
  scrollArea: { flex: 1 },
  detailContainer: { gap: 15 },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#5C2928",
    marginBottom: 10,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#5C2928",
    marginTop: 10,
  },
  paragraph: {
    fontSize: 15,
    color: "#333",
    textAlign: "justify",
    lineHeight: 22,
  },
  note: {
    fontSize: 14,
    color: "#b71c1c",
    fontStyle: "italic",
    marginTop: 5,
    lineHeight: 20,
  },
  footerText: {
    fontSize: 14,
    color: "#444",
    marginTop: 25,
    textAlign: "center",
    fontStyle: "italic",
  },
  creditsText: {
    fontSize: 12,
    color: "#444",
    marginTop: 25,
    textAlign: "center",
    fontStyle: "italic",
  },
  creditsText2: {
    fontSize: 12,
    color: "#444",
    marginTop: -10,
    textAlign: "center",
    fontStyle: "italic",
  },
});
