import React, { useEffect, useState } from "react";
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Modal,
  Alert,
} from "react-native";
import { useRouter, useRootNavigationState } from "expo-router";
import NetInfo from "@react-native-community/netinfo";
import { VideoView, useVideoPlayer } from "expo-video";
import { supabase } from "@/supabase/supabaseClient";

export default function SplashScreen() {
  const [hasConnection, setHasConnection] = useState<boolean | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  const router = useRouter();
  const rootNavigation = useRootNavigationState();

  /** 🎬 Load BayadBox intro video */
  const player = useVideoPlayer(require("@/assets/images/BayadBox.mp4"), (p) => {
    p.play();
  });

  /** 📶 Monitor Internet Connection */
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setHasConnection(state.isConnected ?? false);
    });
    return () => unsubscribe();
  }, []);

  /** 🧭 Handle video completion logic */
  useEffect(() => {
    const callback = async () => {
      if (!rootNavigation?.key) return;

      if (!hasConnection) {
        setShowModal(true);
        return;
      }

      try {
        setCheckingSession(true);

        // 🧩 Check user session
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
          console.log("👤 No session → Go to login");
          router.replace("/login");
          return;
        }

        // 🧩 Check commuter
        const { data: commuter } = await supabase
          .from("commuters")
          .select("is_verified")
          .eq("email", user.email)
          .maybeSingle();

        if (commuter) {
          if (commuter.is_verified) {
            console.log("✅ Verified commuter → Home");
            router.replace("/(usertabs)/home");
          } else {
            console.log("⏳ Unverified commuter → Verification");
            router.replace("/users/UserVerification");
          }
          return;
        }

        // 🧩 Check driver
        const { data: driver } = await supabase
          .from("drivers")
          .select("driver_id")
          .eq("driver_id", user.id)
          .maybeSingle();

        if (driver) {
          console.log("🚗 Driver found → DriverHome");
          router.replace("/(drivertabs)/driverhome");
          return;
        }

        router.replace("/login");
      } catch (error) {
        console.error("❌ Session check error:", error);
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
  }, [hasConnection, rootNavigation?.key, player, router]);

  /** 🔁 Retry Internet */
  const handleRetry = async () => {
    const state = await NetInfo.fetch();
    if (state.isConnected) {
      setHasConnection(true);
      setShowModal(false);
      router.replace("/login");
    } else {
      setHasConnection(false);
      setShowModal(true);
      Alert.alert("Still Offline", "Please check your internet connection.");
    }
  };

  /** 🎥 While checking session, keep showing intro video */
  if (checkingSession) {
    return (
      <View style={styles.container}>
        <VideoView
          player={player}
          style={styles.video}
          contentFit="cover"
          nativeControls={false}
        />
      </View>
    );
  }

  /** 🧱 Main video container */
  return (
    <View style={styles.container}>
      <VideoView
        player={player}
        style={styles.video}
        contentFit="cover"
        nativeControls={false}
      />

      {/* 🔴 No Internet Modal */}
      <Modal visible={showModal} transparent animationType="fade">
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
      </Modal>
    </View>
  );
}

/* 💅 Styles */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "black",
    justifyContent: "center",
    alignItems: "center",
  },
  video: {
    width: "100%",
    height: "100%",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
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
  retryText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
});
