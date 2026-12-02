import { useLocalSearchParams } from 'expo-router';

import { FisheriesScreen } from '@/views';

export default function FisheriesTab() {
  const { species } = useLocalSearchParams<{ species?: string }>();
  return <FisheriesScreen speciesId={species} />;
}
