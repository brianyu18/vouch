import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { act, toast } from '@/lib/api';
import { useHome } from '@/lib/session';
import { RELS, YEARS } from '@/lib/words';
import { back, Btn, Fl, In, Lk, Ops, Scr, Small, Stk, rot, Tip } from '@/ui/kit';
export default function VouchFor() {
  const { id, name = 'them', for: dater } = useLocalSearchParams<{ id: string; name?: string; for?: string }>(), home = useHome().data!, ask = home.asks.find((a) => a.subject === id && (!dater || a.dater === dater));
  const [rel, setRel] = useState<string | null>(null), [years, setYears] = useState<string | null>(null), [line, setLine] = useState('');
  const go = async () => {
    if (!rel) return toast(`Say how you know ${name}`); if (!line.trim()) return toast('Write one line first');
    if (await act('vouch_for', { p_subject: id, p_rel: rel, p_years: years, p_line: line }, `${name} sees it first`)) back();
  };
  return (
    <Scr title={`A good word for ${name}`} foot={<><Btn pri t="Put in a good word" on={go} /><Lk t="I’d rather not" on={() => { if (ask) act('skip_vouch', { p_dater: ask.dater, p_subject: id }); back(); }} /></>}>
      <Stk z={128} w={800} fs={22} style={[{ alignSelf: 'center' }, rot(-6)]}>{name}</Stk>
      {ask && ask.dater !== ask.subject && <Tip t={`${ask.dater_name} asked what you think of ${name}`} />}
      <Fl t="How do you know them?"><Ops all={RELS} v={rel as any} set={setRel} /></Fl>
      <Fl t="For how long?"><Ops all={YEARS} v={years as any} set={setYears} /></Fl>
      <Fl t="What should people know?"><In big placeholder="One true thing about them" value={line} onChangeText={setLine} maxLength={110} /></Fl>
      <Small>Your name and how you know {name} show with it. {name} sees it first and can say no.</Small>
    </Scr>
  );
}
