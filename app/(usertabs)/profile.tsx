import { Ionicons } from "@expo/vector-icons";
import React, { useState, useEffect } from "react";
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { getAuth, signOut } from "firebase/auth";
import { getFirestore, doc, getDoc } from "firebase/firestore";
import { useRouter } from "expo-router";

const auth = getAuth();
const db = getFirestore();
const router = useRouter();

export default function TripHistoryScreen() {
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUser = async () => {
      const user = auth.currentUser;
      if (!user) {
        setLoading(false);
        return;
      }

      try {
        const docRef = doc(db, "users", user.uid);
        const snap = await getDoc(docRef);

        if (snap.exists()) {
          setUserData(snap.data());
        }
      } catch (err) {
        console.error("Error fetching user:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, []);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      router.replace("/login"); 
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* HEADER CARD */}
      <View style={styles.headerCard}>
        <Image
          source={
            userData?.idImageUrl
              ? { uri: userData.idImageUrl } //kani kay ang naa mismo sa firestore
              : require("@/assets/images/profile.jpg") //change to default ni sean ha katung empty person gani
          }
          style={styles.profileImage}
        />
        <View style={styles.profileDetails}>
          {loading ? (
            <ActivityIndicator color="white" />
          ) : userData ? (
            <>
              <Text style={styles.profileName}>
                {userData.firstName} {userData.lastName}
              </Text>
              <Text style={styles.profileSub}>
                RFID: {userData.rfid} {/*wala pay available na rfid */}
              </Text>
              <Text style={styles.profileSub}>
                {userData.email} {/*sample rani sa pagfetch ug data */}
              </Text>
              <View style={styles.verifyRow}>
                <Ionicons name="checkmark-circle" size={14} color="white" />
                <Text style={styles.verifiedText}> Student Verified</Text>
              </View>
            </>
          ) : (
            <Text style={styles.profileName}>No user data</Text>
          )}
        </View>
        <Ionicons name="chevron-forward" size={20} color="white" />
      </View>

      {/* CONTENT CARDS */}
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Settings */}
        <TouchableOpacity style={styles.card}>
          <View style={styles.cardRow}>
            <Ionicons name="settings-outline" size={20} color="#6E1E1E" />
            <Text style={styles.cardText}>Settings</Text>
          </View>
          <Ionicons name="chevron-down" size={18} color="#6E1E1E" />
        </TouchableOpacity>

        {/* Terms */}
        <TouchableOpacity style={styles.card}>
          <View style={styles.cardRow}>
            <Ionicons name="document-text-outline" size={20} color="#6E1E1E" />
            <Text style={styles.cardText}>Terms and Conditions</Text>
          </View>
          <Ionicons name="chevron-down" size={18} color="#6E1E1E" />
        </TouchableOpacity>

        {/* Divider */}
        <View style={styles.divider} />

        {/* Logout */}
        <TouchableOpacity style={styles.card} onPress={handleLogout}>
          <View style={styles.cardRow}>
            <Ionicons name="log-out-outline" size={20} color="#6E1E1E" />
            <Text style={styles.cardText}>Log Out</Text>
          </View>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: "#F2F4F8" 
  },
  headerCard: {
    backgroundColor: "#6E1E1E",
    padding: 16,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    margin: 16,
  },
  profileImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: 12,
  },
  profileDetails: {
    flex: 1,
  },
  profileName: { 
    color: "white", 
    fontSize: 16, 
    fontWeight: "bold" 
  },
  profileSub: { 
    color: "#ccc", 
    fontSize: 12, 
    marginTop: 2 
  },
  verifyRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
  },
  verifiedText: {
    color: "white",
    fontSize: 12,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContainer: { 
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  card: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  cardText: {
    fontSize: 14,
    fontWeight: "500",
    marginLeft: 10,
    color: "#333",
  },
  divider: {
    height: 1,
    backgroundColor: "#ccc",
    marginVertical: 20,
  },
});
