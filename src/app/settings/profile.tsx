import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Btn, Field, Screen, Txt, space, toast } from '../../design';
import { useStore } from '../../core/store';
import type { PlanInput } from '../../core/programPlan';
import type { ExperienceLevel } from '../../core/WorkoutBuilderEngine';
import { keepPhoto } from '../../data/files';
import { Avatar } from '../../ui/bits';
import { BodyForm, bodyError } from '../../ui/bodyForm';
import type { BodyValues } from '../../ui/bodyForm';
import { EquipmentChoice, GoalChoice, LevelChoice } from '../../ui/plan';
import { useProfile } from '../../ui/hooks';
import { mutate } from '../../ui/useQuery';

export default function EditProfile() {
  const router = useRouter();
  const store = useStore.getState;
  const { user, unit } = useProfile();
  const stats = useStore((s) => s.latestStats)!;
  const [name, setName] = useState(user.username);
  const [photo, setPhoto] = useState(user.avatarUri);
  const [body, setBody] = useState<BodyValues>({ unit, age: stats.age, heightCm: stats.height, weightKg: stats.weight });
  const [level, setLevel] = useState(stats.experience as ExperienceLevel);
  const [goal, setGoal] = useState<PlanInput['goal']>(user.goal ?? 'General Fitness');
  const [equipment, setEquipment] = useState<PlanInput['equipment']>(user.equipment ?? 'Full Gym');
  const [error, setError] = useState<string | null>(null);

  const choose = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
      if (!r.canceled) setPhoto(r.assets[0].uri);
    } catch {
      toast('That photo could not be opened. Try another one.');
    }
  };

  const save = () => {
    const problem = !name.trim() ? 'Enter a name.' : bodyError(body);
    if (problem) return setError(problem);
    mutate(() => {
      let avatarUri = photo;
      if (photo && photo !== user.avatarUri) {
        try { avatarUri = keepPhoto(photo); } catch { avatarUri = user.avatarUri; toast('The photo could not be saved, but everything else was.'); }
      }
      store().updateProfile({ username: name, avatarUri, goal, equipment });
      if (body.unit !== unit) store().updateUserSettings(body.unit, user.biometricEnabled);
      if (body.age !== stats.age || body.heightCm !== stats.height || body.weightKg !== stats.weight || level !== stats.experience) store().saveUserStats(body.age, body.weightKg, body.heightCm, level);
    });
    router.back();
  };

  return (
    <Screen modal title="Edit profile" footer={<>{error ? <Txt v="small" c="danger" accessibilityLiveRegion="polite">{error}</Txt> : null}<Btn title="Save profile" onPress={save} /></>}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Avatar uri={photo} name={name} size={76} />
        <View style={{ gap: space.xs, alignItems: 'flex-start' }}>
          <Btn title={photo ? 'Change photo' : 'Add a photo'} icon="camera" small kind="plain" onPress={() => void choose()} />
          {photo ? <Btn title="Remove photo" small kind="quiet" onPress={() => setPhoto(null)} /> : null}
        </View>
      </View>
      <Field label="Name" value={name} onChangeText={(v) => { setName(v); setError(null); }} maxLength={40} />
      <BodyForm value={body} onChange={(b) => { setBody(b); setError(null); }} />
      <GoalChoice value={goal} onChange={(c) => c.goal && setGoal(c.goal)} />
      <LevelChoice value={level} onChange={setLevel} />
      <EquipmentChoice value={equipment} onChange={(c) => c.equipment && setEquipment(c.equipment)} />
      <Txt v="small" c="textMuted">Goal, level and equipment shape the next plan you build. Your current plan does not change.</Txt>
    </Screen>
  );
}
