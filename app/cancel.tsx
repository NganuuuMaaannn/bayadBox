import React, { useEffect } from "react";
import {
  StyleSheet,
  Text,
  ScrollView,
  Dimensions,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import LottieView from "lottie-react-native";

const { height } = Dimensions.get("window");

export default function UserVerification() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const timer = setTimeout(() => {
      router.replace("/(usertabs)/home");
    }, 2500);
  
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <SafeAreaView style={styles.safeArea}>
        <ScrollView 
            contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + (insets.bottom > 0 ? 80 : 120) }]} 
            showsVerticalScrollIndicator={false}
        >
            <LottieView
                source={require("@/assets/animations/error.json")}
                autoPlay
                loop={false}
                style={{ width: 200, height: 200 }}
            />
            <Text style={styles.title}>Payment Cancelled!</Text>
            <Text style={styles.instruction}>Returning back to home screen..</Text>
        </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { 
    flex: 1, 
    backgroundColor: "#F2F4F8" 
  },
  logoutButton: {
    position: "absolute",
    top: 50,
    left: 20,
    zIndex: 10,
    padding: 6,
  },
  container: {
    flexGrow: 1,
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: height * 0.2,
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    color: "#5C2928",
    marginBottom: 10,
    textAlign: "center",
  },
  instruction: {
    textAlign: "center",
    fontSize: 14,
    color: "#333",
    lineHeight: 22,
    marginBottom: 40,
    paddingHorizontal: 10,
  },
});
