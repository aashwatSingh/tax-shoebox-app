import { Tabs } from 'expo-router';
import { Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '@/theme/colors';

/**
 * Custom tab bar — minimal label-based design that fits the paper aesthetic.
 * No icons for v1; we'll add tasteful line icons later. The center "+" tab
 * is a Pressable that opens the capture modal directly rather than being a
 * real tab destination.
 */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.paperElevated,
          borderTopColor: colors.rule,
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 90 : 70,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          letterSpacing: 0.8,
          textTransform: 'uppercase',
        },
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.inkFaint,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Receipts',
          tabBarLabel: 'Receipts',
          tabBarIcon: ({ focused }) => (
            <TabDot focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Dashboard',
          tabBarLabel: 'Dashboard',
          tabBarIcon: ({ focused }) => (
            <TabDot focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="mileage"
        options={{
          title: 'Mileage',
          tabBarLabel: 'Mileage',
          tabBarIcon: ({ focused }) => (
            <TabDot focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Account',
          tabBarLabel: 'Account',
          tabBarIcon: ({ focused }) => (
            <TabDot focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}

function TabDot({ focused }: { focused: boolean }) {
  return (
    <View
      style={{
        width: 4,
        height: 4,
        borderRadius: 2,
        backgroundColor: focused ? colors.stamp : 'transparent',
        marginTop: 4,
      }}
    />
  );
}
