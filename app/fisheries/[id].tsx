import { useLocalSearchParams } from 'expo-router';

import { FisheryScreen } from '@/views';

export default function FisheryRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <FisheryScreen fisheryId={id ?? ''} />;
}
