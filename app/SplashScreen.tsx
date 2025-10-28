import React, { useEffect, useState } from "react";
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Alert,
} from "react-native";
import { useRouter, useRootNavigationState } from "expo-router";
import NetInfo from "@react-native-community/netinfo";
import { VideoView, useVideoPlayer } from "expo-video";
import { supabase } from "@/supabase/supabaseClient";

export default function SplashScreen() {
  const [hasConnection, setHasConnection] = useState<boolean | null>(null);
  const [checkingSession, setCheckingSession] = useState(false);
  const [showNoInternet, setShowNoInternet] = useState(false);

  const router = useRouter();
  const rootNavigation = useRootNavigationState();


  const player = useVideoPlayer(require("@/assets/images/BayadBox.mp4"), (p) => {
    
  });

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const connected = state.isConnected ?? false;
      console.log("📡 Internet status:", connected ? "online" : "offline");
      setHasConnection(connected);
      setShowNoInternet(!connected);

      if (connected) {
        setTimeout(() => {
          console.log("Playing splash video now...");
          try {
            player.play();
          } catch (e) {
            console.log("Video play failed:", e);
          }
        }, 500);
      }
    });
    return () => unsubscribe();
  }, [player]);

  useEffect(() => {
    const callback = async () => {
      if (!rootNavigation?.key || !hasConnection) return;

      try {
        setCheckingSession(true);
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
          router.replace("/login");
          return;
        }

        const { data: commuter } = await supabase
          .from("commuters")
          .select("is_verified")
          .eq("email", user.email)
          .maybeSingle();

        if (commuter) {
          if (commuter.is_verified) {
            router.replace("/(usertabs)/home");
          } else {
            router.replace("/users/UserVerification");
          }
          return;
        }

        const { data: driver } = await supabase
          .from("drivers")
          .select("driver_id")
          .eq("driver_id", user.id)
          .maybeSingle();

        if (driver) {
          router.replace("/(drivertabs)/driverhome");
          return;
        }

        router.replace("/login");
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
      console.log("Internet restored — starting video");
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
        <Text style={{ color: "white" }}>Checking internet...</Text>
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
    backgroundColor: "black",
    justifyContent: "center",
    alignItems: "center",
  },
  video: {
    width: "100%",
    height: "100%",
  },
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
  retryText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
});
