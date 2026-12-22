import { useRouter } from 'expo-router';
import { IconBtn, Screen } from '../../design';
import { ExerciseBrowser } from '../../ui/ExerciseBrowser';

export default function Exercises() {
  const router = useRouter();
  const create = () => router.push('/exercises/new');
  return (
    <Screen title="Exercises" back noScroll actions={<IconBtn name="plus" label="Add your own exercise" onPress={create} />}>
      <ExerciseBrowser onPick={(e) => router.push(`/exercises/${e.id}`)} onCreate={create} />
    </Screen>
  );
}
