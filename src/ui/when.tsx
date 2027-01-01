import DateTimePicker from '@react-native-community/datetimepicker';
import { Platform, View } from 'react-native';
import { day, time } from '@/lib/words';
import { C, T, Tap } from './kit';

/** A day and a time, with the phone's own picker where there is one. */
export function When({ v, set, days = 21 }: { v: Date; set: (d: Date) => void; days?: number }) {
  const all = Array.from({ length: Math.min(days, 7) }, (_, i) => { const d = new Date(v); const t = new Date(); d.setFullYear(t.getFullYear(), t.getMonth(), t.getDate() + i); return d; });
  const chip = (on: boolean) => ({ minHeight: 42, paddingHorizontal: 13, borderWidth: 1.25, borderColor: on ? C.ink : C.line, backgroundColor: on ? C.lime : '#fff', borderRadius: 21, justifyContent: 'center' as const });
  const hour = (h: number) => { const d = new Date(v); d.setHours(Math.floor(h), (h % 1) * 60, 0, 0); return d; };
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>{all.map((d) => <Tap key={d.toDateString()} label={day(d.toISOString())} on={d.toDateString() === v.toDateString()} onPress={() => set(d)} style={chip(d.toDateString() === v.toDateString())}><T w={600} z={14.5}>{day(d.toISOString()).replace('Tonight', 'Today')}</T></Tap>)}</View>
      {Platform.OS === 'ios' ? <DateTimePicker mode="datetime" display="compact" minuteInterval={5} value={v} minimumDate={new Date()} maximumDate={new Date(Date.now() + days * 864e5)} onChange={(_, d) => d && set(d)} style={{ alignSelf: 'flex-start' }} />
        : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>{[9, 11, 13, 15, 17, 18, 19, 20, 21].map((h) => <Tap key={h} label={time(hour(h).toISOString())} on={v.getHours() === h} onPress={() => set(hour(h))} style={chip(v.getHours() === h)}><T w={600} z={14.5}>{time(hour(h).toISOString())}</T></Tap>)}</View>}
    </View>
  );
}
