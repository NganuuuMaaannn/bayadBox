import { Feather } from "@expo/vector-icons";
import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

export default function DriverLive() {
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Live Preview</Text>
        </View>
        <Feather style={styles.titleIcon} name="airplay" />
      </View>

      <ScrollView 
        style={styles.scrollArea}
        contentContainerStyle={[
          styles.scrollContainer,
          { paddingBottom: insets.bottom + 70 }, 
        ]}
        showsVerticalScrollIndicator={false}
      > 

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
});
