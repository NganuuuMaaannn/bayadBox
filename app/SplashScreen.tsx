import NetInfo from "@react-native-community/netinfo";
import { useRootNavigationState, useRouter } from "expo-router";
import { VideoView, useVideoPlayer } from "expo-video";
import React, { useEffect, useState } from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function SplashScreen() {
  const player = useVideoPlayer(require("@/assets/images/BayadBox.mp4"), (p) => {
    p.play();
  });

  const router = useRouter();
  const rootNavigation = useRootNavigationState();

  const [hasConnection, setHasConnection] = useState<boolean | null>(null);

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
          router.replace("/login");
        } else {
          Alert.alert("No Internet", "Please check your connection.");
        }
      }
    };

    const subscription = player.addListener("playToEnd", callback);

    return () => {
      player.removeListener("playToEnd", callback);
      subscription.remove?.();
    };
  }, [hasConnection, rootNavigation?.key]);

  return (
    <View style={styles.container}>
      <VideoView
        player={player}
        style={styles.video}
        contentFit="cover"
        nativeControls={false}
      />

      {hasConnection === false && (
        <View style={styles.overlay}>
          <Text style={styles.errorText}>No Internet Connection</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={async () => {
              const state = await NetInfo.fetch();
              if (state.isConnected) {
                setHasConnection(true);
                router.replace("/login");
              } else {
                Alert.alert("Still Offline", "Please try again.");
              }
            }}
          >
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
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
  video: {
    width: "100%",
    height: "100%",
  },
  overlay: {
    position: "absolute",
    bottom: 80,
    alignItems: "center",
  },
  errorText: {
    color: "white",
    fontSize: 18,
    marginBottom: 10,
  },
  retryButton: {
    backgroundColor: "#6E1E1E",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  retryText: {
    color: "white",
    fontWeight: "600",
  },
});
