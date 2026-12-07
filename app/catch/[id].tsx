import { useLocalSearchParams } from 'expo-router';

import { CatchScreen } from '@/views';

export default function CatchRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CatchScreen catchId={id ?? ''} />;
}
