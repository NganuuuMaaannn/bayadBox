import { useRootNavigationState, useRouter } from "expo-router";
import { VideoView, useVideoPlayer } from "expo-video";
import React from "react";
import { StyleSheet, View } from "react-native";

export default function SplashScreen() {
  const player = useVideoPlayer(require("@/assets/images/BayadBox.mp4"), (p) => {
    p.play();
  });

  const router = useRouter();
  const rootNavigation = useRootNavigationState();

  player.addListener("playToEnd", () => {
    if (rootNavigation?.key) {
      router.replace("/login");
    }
  });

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
