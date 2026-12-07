import { useLocalSearchParams } from 'expo-router';

import { EditCatchScreen, RegisterCatchScreen } from '@/views';

export default function RegisterRoute() {
  const { species, edit } = useLocalSearchParams<{ species?: string; edit?: string }>();
  if (edit) return <EditCatchScreen catchId={edit} />;
  return <RegisterCatchScreen initialSpeciesId={species} />;
}
