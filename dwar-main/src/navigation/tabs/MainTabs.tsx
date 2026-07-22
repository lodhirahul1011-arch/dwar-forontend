import React from 'react';
import { StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SvgProps } from 'react-native-svg';

import HomeStack from './stacks/HomeStack';
import MembersStack from './stacks/MembersStack';
import DeliveryStack from './stacks/DeliveryStack';
import AnalyticsStack from './stacks/AnalyticsStack';
import SettingsStack from './stacks/SettingsStack';
import HomeActiveSvg from '../../assets/icons/tabs/Home.svg';
import HomeOutlineSvg from '../../assets/icons/tabs/Home-outline.svg';
import MembersActiveSvg from '../../assets/icons/tabs/Members.svg';
import MembersOutlineSvg from '../../assets/icons/tabs/Members-outline.svg';
import DeliveryActiveSvg from '../../assets/icons/tabs/Delivery.svg';
import DeliveryOutlineSvg from '../../assets/icons/tabs/Delivery-outline.svg';
import AnalyticsActiveSvg from '../../assets/icons/tabs/analytics.svg';
import AnalyticsOutlineSvg from '../../assets/icons/tabs/analytics-outiline.svg';
import SettingsActiveSvg from '../../assets/icons/tabs/settings.svg';
import SettingsOutlineSvg from '../../assets/icons/tabs/settings-outline.svg';

export type MainTabsParamList = {
  HomeStack: undefined;
  MembersStack: undefined;
  DeliveryStack: undefined;
  AnalyticsStack: undefined;
  SettingsStack: undefined;
};

const ACTIVE_COLOR = '#2362EB';
const INACTIVE_COLOR = '#111111';

const Tab = createBottomTabNavigator<MainTabsParamList>();

type TabIconConfig = {
  active: React.ComponentType<SvgProps>;
  inactive: React.ComponentType<SvgProps>;
  width: number;
  height: number;
};

const TAB_ICONS: Record<keyof MainTabsParamList, TabIconConfig> = {
  HomeStack: {
    active: HomeActiveSvg,
    inactive: HomeOutlineSvg,
    width: 78,
    height: 59,
  },
  MembersStack: {
    active: MembersActiveSvg,
    inactive: MembersOutlineSvg,
    width: 78,
    height: 59,
  },
  DeliveryStack: {
    active: DeliveryActiveSvg,
    inactive: DeliveryOutlineSvg,
    width: 78,
    height: 59,
  },
  AnalyticsStack: {
    active: AnalyticsActiveSvg,
    inactive: AnalyticsOutlineSvg,
    width: 78,
    height: 59,
  },
  SettingsStack: {
    active: SettingsActiveSvg,
    inactive: SettingsOutlineSvg,
    width: 78,
    height: 59,
  },
};

function TabIcon({
  routeName,
  focused,
}: {
  routeName: keyof MainTabsParamList;
  focused: boolean;
}) {
  const icon = TAB_ICONS[routeName];
  const SvgIcon = focused ? icon.active : icon.inactive;

  return (
    <View style={styles.iconWrapper}>
      <SvgIcon
        width={icon.width}
        height={icon.height}
        color={focused ? ACTIVE_COLOR : INACTIVE_COLOR}
      />
    </View>
  );
}

export default function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: styles.tabBar,
        tabBarItemStyle: styles.tabBarItem,
        tabBarIcon: ({ focused }) => (
          <TabIcon
            routeName={route.name as keyof MainTabsParamList}
            focused={focused}
          />
        ),
      })}
    >
      <Tab.Screen
        name="HomeStack"
        component={HomeStack}
        options={{ title: 'Home' }}
      />
      <Tab.Screen
        name="MembersStack"
        component={MembersStack}
        options={{ title: 'Members' }}
      />
      <Tab.Screen
        name="DeliveryStack"
        component={DeliveryStack}
        options={{ title: 'Delivery' }}
      />
      <Tab.Screen
        name="AnalyticsStack"
        component={AnalyticsStack}
        options={{ title: 'Analytics' }}
      />
      <Tab.Screen
        name="SettingsStack"
        component={SettingsStack}
        options={{ title: 'Settings' }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    height: 86,
    paddingTop: 10,
    paddingBottom: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  tabBarItem: {
    paddingTop: 2,
  },
  iconWrapper: {
    width: 78,
    height: 59,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
