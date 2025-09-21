import { Feather, Ionicons, MaterialIcons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React from "react";
import {
  Pressable,
  PressableProps,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useEffect } from "react";
import * as SecureStore from 'expo-secure-store';
import { supabase } from '@/supabase/supabaseClient';

// Custom tab bar button that disables ripple + opacity
const NoEffectTabBarButton = React.forwardRef<any, PressableProps>(
  ({ children, ...props }, ref) => (
    <Pressable
      ref={ref}
      {...props}
      android_ripple={undefined}
      style={[props.style as any, { opacity: 1 }]}
    >
      {children}
    </Pressable>
  )
);

NoEffectTabBarButton.displayName = "NoEffectTabBarButton";

export default function TabsLayout() {
  
  useEffect(() => {
    const restoreSession = async () => {
      const accessToken = await SecureStore.getItemAsync("access_token");
      const refreshToken = await SecureStore.getItemAsync("refresh_token");
  
      if (accessToken && refreshToken) {
        const { data, error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (error) {
          console.log("restore session error:", error);
          await SecureStore.deleteItemAsync("access_token");
          await SecureStore.deleteItemAsync("refresh_token");
        } else if (!data.session) {

          await SecureStore.deleteItemAsync("access_token");
          await SecureStore.deleteItemAsync("refresh_token");
        }
      }
    };
  
    restoreSession();
  }, []);
  

  return (
    <SafeAreaProvider>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarShowLabel: true,
          tabBarStyle: {
            height: 75,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            backgroundColor: "#fff",
            position: "absolute",
          },
          tabBarActiveTintColor: "#5C2018",
          tabBarInactiveTintColor: "gray",
          
          tabBarButton: (props) => <NoEffectTabBarButton {...props} />,
        }}
      >
        <Tabs.Screen
          name="driverhome"
          options={{
            title: "Home",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="home" size={size} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="drivertapintapout"
          options={{
            title: "Tap-In/Out",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="card" size={size} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="driverlivepreview"
          options={{
            title: "Live",
            tabBarIcon: ({ focused }) => (
              <View
                style={[
                  styles.qrButton,
                  { borderColor: focused ? "#5C2018" : "#999" },
                ]}
              >
                <Feather
                  name="airplay"
                  size={28}
                  color={focused ? "#5C2018" : "#999"}
                />
              </View>
            ),
            tabBarLabel: ({ focused }) => (
              <Text style={{ color: focused ? "#5C2018" : "gray", fontSize: 12 }}>
                Live
              </Text>
            ),
          }}
        />

        <Tabs.Screen
          name="driversummary"
          options={{
            title: "Summary",
            tabBarIcon: ({ color, size }) => (
              <MaterialIcons name="summarize" size={size} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="driverprofile"
          options={{
            title: "Profile",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="person" size={size} color={color} />
            ),
          }}
        />
      </Tabs>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  qrButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 35,
    borderWidth: 2,
  },
});
