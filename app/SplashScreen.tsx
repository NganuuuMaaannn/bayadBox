import React, { useRef } from "react";
import { StyleSheet, View } from "react-native";
import { VideoView, useVideoPlayer } from "expo-video";
import { useRouter, useRootNavigationState } from "expo-router";

export default function SplashScreen() {
  const player = useVideoPlayer(require("@/assets/images/BayadBox.mp4"), (p) => {
    p.play();
  });

  const router = useRouter();
  const rootNavigation = useRootNavigationState();

  // Listen for end of video
  player.addListener("playToEnd", () => {
    if (rootNavigation?.key) {
      // ✅ ensures router is mounted
      router.replace("/login");
    }
  });

  return (
    <View style={styles.container}>
      <VideoView
        player={player}
        style={styles.video}
        contentFit="cover"
        nativeControls={false}   // ✅ this disables native controls
        />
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
});
