import { Redirect } from 'expo-router';
import { useStore } from '../core/store';

export default function Index() {
  const ready = useStore((s) => !!s.user && !!s.latestStats);
  return <Redirect href={ready ? '/today' : '/onboarding'} />;
}
