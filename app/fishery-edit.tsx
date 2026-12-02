import { useLocalSearchParams } from 'expo-router';

import { FisheryEditScreen } from '@/views';

export default function FisheryEditRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <FisheryEditScreen fisheryId={id} />;
}
