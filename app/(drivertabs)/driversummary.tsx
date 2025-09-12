import { MaterialIcons } from "@expo/vector-icons";
import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

export default function DriverSummary() {
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Summary</Text>
          <Text style={styles.subHeader}>As of July 8, 2025</Text>
        </View>
        <MaterialIcons style={styles.titleIcon} name="summarize" />
      </View>

      <ScrollView 
        style={styles.scrollArea}
        contentContainerStyle={[
          styles.scrollContainer,
          { paddingBottom: insets.bottom + 70 }, 
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Summary */}
        <View style={styles.section}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Date: July 8, 2025</Text>
              <Text style={styles.summaryValue}>Fare Calculated</Text>
              <Text style={styles.summaryFare}>PHP 504</Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryValue}>Trip Summary</Text>
              <Text style={styles.summaryText}>Route: Indangan to San Pedro</Text>
              <Text style={styles.summaryText}>Distance: 8.8 km</Text>
              <Text style={styles.summaryText}>
                Trip Duration: 2 hours 21 minutes
              </Text>
            </View>
          </View>
        </View> 
        <View style={styles.section}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Date: July 8, 2025</Text>
              <Text style={styles.summaryValue}>Fare Calculated</Text>
              <Text style={styles.summaryFare}>PHP 504</Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryValue}>Trip Summary</Text>
              <Text style={styles.summaryText}>Route: Indangan to San Pedro</Text>
              <Text style={styles.summaryText}>Distance: 8.8 km</Text>
              <Text style={styles.summaryText}>
                Trip Duration: 2 hours 21 minutes
              </Text>
            </View>
          </View>
        </View>
        <View style={styles.section}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Date: July 8, 2025</Text>
              <Text style={styles.summaryValue}>Fare Calculated</Text>
              <Text style={styles.summaryFare}>PHP 504</Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryValue}>Trip Summary</Text>
              <Text style={styles.summaryText}>Route: Indangan to San Pedro</Text>
              <Text style={styles.summaryText}>Distance: 8.8 km</Text>
              <Text style={styles.summaryText}>
                Trip Duration: 2 hours 21 minutes
              </Text>
            </View>
          </View>
        </View>       
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: "#F2F4F8" 
  },
  scrollContainer: { 
    paddingHorizontal: 16,
    paddingBottom: 20, 
  },
  scrollArea: {
    flex: 1,
  },

  // Header
  header: {
    backgroundColor: "#5C2928",
    padding: 20,
    borderRadius: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    margin: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
  },
  subHeader: {
    color: "white", 
    fontSize: 10,
    fontWeight: "bold",
    marginTop: 5
  }, 
  titleIcon: { 
    color: "white", 
    fontSize: 28,
    flexDirection: "row",
  },

  // Section
  section: { 
    marginTop: 0,
    marginBottom: 16 
  },

  // Summary
  summaryRow: { 
    flexDirection: "row", 
    gap: 10 
  },
  summaryCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 12,
    elevation: 3,
  },
  summaryLabel: { 
    fontSize: 12, 
    color: "#666", 
    marginBottom: 20 
  },
  summaryValue: { 
    fontSize: 14, 
    fontWeight: "bold", 
    marginVertical: 4, 
  },
  summaryFare: { 
    fontSize: 18, 
    fontWeight: "bold", 
    color: "#000" 
  },
  summaryText: { 
    fontSize: 12, 
    color: "#444" 
  },
});
