import React, { useEffect, useState } from "react";
import { View, StyleSheet, Text, TouchableOpacity, Alert } from "react-native";
import { useRouter, useRootNavigationState } from "expo-router";
import NetInfo from "@react-native-community/netinfo";
import { VideoView, useVideoPlayer } from "expo-video";
import { supabase } from "@/supabase/supabaseClient";
import AsyncStorage from "@react-native-async-storage/async-storage";

export default function SplashScreen() {
  const [hasConnection, setHasConnection] = useState<boolean | null>(null);
  const [checkingSession, setCheckingSession] = useState(false);
  const [showNoInternet, setShowNoInternet] = useState(false);

  const router = useRouter();
  const rootNavigation = useRootNavigationState();

  const player = useVideoPlayer(require("@/assets/images/BayadBox.mp4"), () => {});

  // 🔹 Internet listener
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const connected = state.isConnected ?? false;
      console.log("📡 Internet status:", connected ? "online" : "offline");
      setHasConnection(connected);
      setShowNoInternet(!connected);

      if (connected) {
        setTimeout(() => {
          try {
            player.play();
          } catch (e) {
            console.log("🎬 Video play failed:", e);
          }
        }, 500);
      }
    });
    return () => unsubscribe();
  }, [player]);

  // 🔹 Session check when splash video ends
  useEffect(() => {
    const callback = async () => {
      if (!rootNavigation?.key || !hasConnection) return;

      try {
        setCheckingSession(true);

        // 🧠 1. Check AsyncStorage for previous login
        const saved = await AsyncStorage.getItem("userSession");
        if (saved) {
          const { email, type } = JSON.parse(saved);

          // Verify user status before routing
          if (type === "commuter") {
            const { data } = await supabase
              .from("commuters")
              .select("is_verified")
              .eq("email", email)
              .maybeSingle();

            router.replace(
              data?.is_verified
                ? "/(usertabs)/home"
                : "/users/UserVerification"
            );
            return;
          }

          if (type === "driver") {
            const { data } = await supabase
              .from("drivers")
              .select("is_verified")
              .eq("email", email)
              .maybeSingle();

            router.replace(
              data?.is_verified
                ? "/(drivertabs)/driverhome"
                : "/drivers/DriverVerification"
            );
            return;
          }
        }

        // 🧩 2. Fallback to Supabase session check
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          router.replace("/(usertabs)/home");
        } else {
          router.replace("/login");
        }
      } catch (error) {
        console.error("Session check error:", error);
        router.replace("/login");
      } finally {
        setCheckingSession(false);
      }
    };

    const subscription = player.addListener("playToEnd", callback);
    return () => {
      player.removeListener("playToEnd", callback);
      subscription.remove?.();
    };
  }, [hasConnection, player, router, rootNavigation?.key]);

  const handleRetry = async () => {
    const state = await NetInfo.fetch();
    if (state.isConnected) {
      setHasConnection(true);
      setShowNoInternet(false);
      console.log("🌐 Internet restored — restarting video");
      player.play();
    } else {
      setHasConnection(false);
      setShowNoInternet(true);
      Alert.alert("Still Offline", "Please check your internet connection.");
    }
  };

  if (hasConnection === null) {
    return (
      <View style={styles.center}>
        <Text style={{ color: "black" }}>Checking internet...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <VideoView
        player={player}
        style={styles.video}
        contentFit="cover"
        nativeControls={false}
      />

      {showNoInternet && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>No Internet</Text>
            <Text style={styles.modalMessage}>
              Please check your connection and try again.
            </Text>
            <TouchableOpacity style={styles.retryButton} onPress={handleRetry}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "black",
    justifyContent: "center",
    alignItems: "center",
  },
  center: {
    flex: 1,
    backgroundColor: "white",
    justifyContent: "center",
    alignItems: "center",
  },
  video: { width: "100%", height: "100%" },
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.8)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: "#fff",
    padding: 25,
    borderRadius: 12,
    width: "80%",
    alignItems: "center",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 10,
  },
  modalMessage: {
    fontSize: 16,
    color: "#333",
    marginBottom: 20,
    textAlign: "center",
  },
  retryButton: {
    backgroundColor: "#5C2928",
    paddingVertical: 10,
    paddingHorizontal: 30,
    borderRadius: 8,
  },
  retryText: { color: "#fff", fontSize: 16, fontWeight: "600" },
});
