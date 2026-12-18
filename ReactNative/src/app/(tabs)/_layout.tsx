import { View } from "react-native";
import { Tabs } from "expo-router";

import { fonts } from "@/theme";
import AnimatedTabIcon from "@/components/AnimatedTabIcon";
import { FloatingTranscriberBubble } from "@/components/FloatingTranscriberBubble";

export default function TabsLayout() {
  return (
    <View style={{ flex: 1 }}>
      <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#FF5E3A",
        tabBarInactiveTintColor: "#8E9BAE",
        tabBarStyle: {
          backgroundColor: "#11141A",
          borderTopColor: "#1E232C",
          borderTopWidth: 1.5,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          height: 68,
          paddingTop: 8,
          paddingBottom: 8,
          elevation: 12,
          shadowColor: "#000000",
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.35,
          shadowRadius: 10,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.bodyMedium,
          fontSize: 10,
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size, focused }) => (
            <AnimatedTabIcon name="home-outline" color={color} size={size} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: "Notes",
          tabBarIcon: ({ color, size, focused }) => (
            <AnimatedTabIcon name="journal-outline" color={color} size={size} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="snippets"
        options={{
          title: "Snippets",
          tabBarIcon: ({ color, size, focused }) => (
            <AnimatedTabIcon name="flash-outline" color={color} size={size} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="dictionary"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="insights"
        options={{
          href: null,
        }}
      />
    </Tabs>
      <FloatingTranscriberBubble />
    </View>
  );
}
