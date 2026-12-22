import React, { useState } from 'react';
import { Block, Btn, Row, Screen, Section, Txt, errorText, toast } from '../../design';
import { useStore } from '../../core/store';
import { readBackup, workoutsCsv } from '../../data/backup';
import { readPhoto, shareCsv, shareJson, sharePdf } from '../../data/files';
import { trainingReportHtml } from '../../data/report';
import { workoutDays } from '../../data/analytics';
import { todayLocalStr } from '../../utils/dateUtils';
import { plural } from '../../utils/format';
import { useProfile } from '../../ui/hooks';
import { restoreFromFile } from '../../ui/restore';
import { useQuery } from '../../ui/useQuery';

export default function Data() {
  const { user, unit } = useProfile();
  const [busy, setBusy] = useState<string | null>(null);
  const workouts = useQuery(() => workoutDays(user.id).length);

  const run = (name: string, work: () => Promise<void>) => async () => {
    if (busy) return;
    setBusy(name);
    try {
      await work();
    } catch (e) {
      toast(errorText(e, 'That did not work. Check that your phone has free space and try again.'));
    } finally {
      setBusy(null);
    }
  };
  const today = todayLocalStr();
  const backup = run('backup', async () => shareJson(`fitconnect-backup-${today}.json`, JSON.stringify(readBackup(await readPhoto(user.avatarUri)))));
  const csv = run('csv', () => shareCsv(`fitconnect-workouts-${today}.csv`, workoutsCsv(unit)));
  const pdf = run('pdf', () => sharePdf(`fitconnect-report-${today}.pdf`, trainingReportHtml({ userId: user.id, name: user.username, unit, goal: user.goal, records: useStore.getState().getPersonalRecords() })));

  return (
    <Screen back title="Your data">
      <Section title="Backup">
        <Block>
          <Txt c="textMuted">One file with everything: profile, workouts, records, plans, meals, steps and settings. Save it to your cloud drive or another device.</Txt>
          <Btn title="Back up now" icon="export" busy={busy === 'backup'} onPress={() => void backup()} />
        </Block>
        <Row icon="import" title="Restore a backup" detail="The file is checked before anything changes" onPress={() => void restoreFromFile(true)} />
      </Section>
      <Section title="Export" note={workouts ? undefined : 'Exports are available once you have logged a workout.'}>
        <Row icon="list" title={busy === 'pdf' ? 'Preparing the report' : 'Training report, PDF'} detail="Records, volume and the last 12 weeks, ready to print or send" onPress={workouts ? () => void pdf() : undefined} />
        <Row icon="export" title={busy === 'csv' ? 'Preparing the file' : 'Every set, CSV'} detail={`${plural(workouts, 'workout')}, for a spreadsheet`} onPress={workouts ? () => void csv() : undefined} />
      </Section>
    </Screen>
  );
}
