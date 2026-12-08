import { Redirect } from 'expo-router';

import { useSessionStatus } from '@/entities/user';
import { ResetPasswordScreen } from '@/views';

export default function ResetPasswordRoute() {
  const status = useSessionStatus();
  if (status === 'signedIn') return <Redirect href="/" />;
  return <ResetPasswordScreen />;
}
