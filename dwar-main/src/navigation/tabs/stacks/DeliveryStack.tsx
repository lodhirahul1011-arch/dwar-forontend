import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import DeliveryHome from '../../../features/delivery/screens/DeliveryHome';
import { DeliveryUpcomingDetailsScreen } from '../../../features/delivery/screens/DeliveryUpcomingDetails';

export type DeliveryStackParamList = {
  DeliveryHome: undefined;
  DeliveryDetails: {
    scheduleId?: string;
    deliveryId?: string;
  };
};

const Stack = createNativeStackNavigator<DeliveryStackParamList>();

export default function DeliveryStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="DeliveryHome" component={DeliveryHome} />
      <Stack.Screen name="DeliveryDetails" component={DeliveryUpcomingDetailsScreen} />
    </Stack.Navigator>
  );
}
