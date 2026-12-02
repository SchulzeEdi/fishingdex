import { useLocalSearchParams } from 'expo-router';

import { FisheriesScreen } from '@/views';

export default function FisheriesRoute() {
  const { species } = useLocalSearchParams<{ species?: string }>();
  return <FisheriesScreen speciesId={species} />;
}
