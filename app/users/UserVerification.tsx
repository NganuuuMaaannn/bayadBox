import React, { useEffect, useRef, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Animated,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { supabase } from "@/supabase/supabaseClient";
import LottieView from "lottie-react-native";

const { height } = Dimensions.get("window");

export default function UserVerification() {
  const router = useRouter();
  const [isVerified, setIsVerified] = useState(false);
  const insets = useSafeAreaInsets();

  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;
  const successAnim = useRef<LottieView>(null);

  /** 🔁 Animate dots */
  useEffect(() => {
    const animateDot = (dot: Animated.Value, delay: number) => {
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dot, {
            toValue: -8,
            duration: 250,
            useNativeDriver: true,
          }),
          Animated.timing(dot, {
            toValue: 0,
            duration: 250,
            useNativeDriver: true,
          }),
        ])
      ).start();
    };
    animateDot(dot1, 0);
    animateDot(dot2, 150);
    animateDot(dot3, 300);
  }, []);

  /** 🟢 Watch realtime verification */
  useEffect(() => {
    let channel: any;
    const subscribeToVerification = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          router.replace("/login");
          return;
        }

        const { data: commuter, error } = await supabase
          .from("commuters")
          .select("is_verified")
          .eq("email", user.email)
          .maybeSingle();

        if (error) throw error;
        if (commuter?.is_verified) {
          setIsVerified(true);
          return;
        }

        channel = supabase
          .channel("commuter-verification-watch")
          .on(
            "postgres_changes",
            {
              event: "UPDATE",
              schema: "public",
              table: "commuters",
              filter: `email=eq.${user.email}`,
            },
            (payload) => {
              if (payload?.new?.is_verified) {
                setIsVerified(true);
              }
            }
          )
          .subscribe();

      } catch (err) {
        console.error("❌ Subscription error:", err);
      }
    };

    subscribeToVerification();
    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  /** 🎉 Redirect after verified */
  useEffect(() => {
    if (isVerified) {
      successAnim.current?.play();
      const timeout = setTimeout(() => {
        router.replace("/(usertabs)/home");
      }, 2500);
      return () => clearTimeout(timeout);
    }
  }, [isVerified]);

  /** 🚪 Logout when pressing top-left icon */
  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      router.replace("/SplashScreen"); // or "/login" if you prefer
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* 🔹 Top-left Logout Icon */}
      {!isVerified && (
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="chevron-back" size={28} color="#5C2928" />
        </TouchableOpacity>
      )}

      <ScrollView 
        contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + (insets.bottom > 0 ? 80 : 120) }]} 
        showsVerticalScrollIndicator={false}
      >
        {isVerified ? (
          <>
            <LottieView
              ref={successAnim}
              source={require("@/assets/animations/success.json")}
              autoPlay
              loop={false}
              style={{ width: 200, height: 200 }}
            />
            <Text style={styles.titleVerify}>Account Verified!</Text>
            <Text style={styles.instruction}>
              Welcome aboard! Redirecting to your dashboard...
            </Text>
          </>
        ) : (
          <>
            <View style={styles.loaderContainer}>
              <Animated.View style={[styles.dot, { transform: [{ translateY: dot1 }] }]} />
              <Animated.View style={[styles.dot, { transform: [{ translateY: dot2 }] }]} />
              <Animated.View style={[styles.dot, { transform: [{ translateY: dot3 }] }]} />
            </View>

            <Text style={styles.title}>Verification Pending</Text>
            <Text style={styles.instruction}>
              Your account is under review. You’ll be automatically logged in once approved.
            </Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F2F4F8" },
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
    fontSize: 22,
    fontWeight: "700",
    color: "#5C2928",
    marginBottom: 10,
    textAlign: "center",
    marginTop: 50,
  },
  titleVerify: {
    fontSize: 22,
    fontWeight: "700",
    color: "#5C2928",
    marginBottom: 10,
    textAlign: "center",
    marginTop: 10,
  },
  instruction: {
    textAlign: "center",
    fontSize: 15,
    color: "#333",
    lineHeight: 22,
    marginBottom: 40,
    paddingHorizontal: 10,
  },
  loaderContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "flex-end",
    gap: 10,
    height: 20,
    marginTop: 100,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#5C2928",
  },
});
