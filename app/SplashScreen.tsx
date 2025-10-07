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

export default function SplashScreen() {
  const [hasConnection, setHasConnection] = useState<boolean | null>(null);
  const [showModal, setShowModal] = useState(false);

  const router = useRouter();
  const rootNavigation = useRootNavigationState();

  const player = useVideoPlayer(require("@/assets/images/BayadBox.mp4"), (p) => {
    p.play();
  });

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setHasConnection(state.isConnected ?? false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const callback = () => {
      if (rootNavigation?.key) {
        if (hasConnection) {
          // router.replace("/login");
          //router.replace("/(drivertabs)/driverhome");
          router.replace("/users/RequestRFID");
        } else {
          setShowModal(true);
        }
      }
    };

    const subscription = player.addListener("playToEnd", callback);

    return () => {
      player.removeListener("playToEnd", callback);
      subscription.remove?.();
    };
  }, [hasConnection, rootNavigation?.key, player, router]);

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

  return (
    <View style={styles.container}>
      <VideoView
        player={player}
        style={styles.video}
        contentFit="cover"
        nativeControls={false}
      />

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
