import { useLocalSearchParams } from 'expo-router';

import { UserScreen } from '@/views';

export default function UserRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <UserScreen userId={id ?? ''} />;
}
