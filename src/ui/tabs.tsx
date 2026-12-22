import { Tabs } from 'expo-router/js-tabs';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, Ic, T, Tap } from './kit';
import type { IconName } from './paths';

export interface Tab { name: string; t: string; icon: IconName; n?: number }
/** The four tabs at the bottom, drawn the same for daters and friends. */
export function Bar({ tabs, first }: { tabs: Tab[]; first: string }) {
  const i = useSafeAreaInsets();
  return (
    <Tabs initialRouteName={first} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: '#fff' } }}
      tabBar={({ state, navigation }) => (
        <View style={{ borderTopWidth: 1.25, borderTopColor: C.line, backgroundColor: '#fff', paddingBottom: Math.max(6, i.bottom) }}>
          <View style={{ flexDirection: 'row', width: '100%', maxWidth: 520, alignSelf: 'center', paddingTop: 4 }}>
            {tabs.map((x) => { const r = state.routes.find((r) => r.name === x.name), on = !!r && state.routes[state.index].key === r.key; return (
              <Tap key={x.name} role="tab" on={on} label={x.n ? `${x.t}, ${x.n} new` : x.t} onPress={() => navigation.navigate(x.name)} style={{ flex: 1, height: 52, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                <Ic n={x.icon} c={on ? C.ink : C.mid} fill={on ? C.lime : 'none'} /><T w={700} z={12.5} c={on ? C.ink : C.mid}>{x.t}</T>
                {!!x.n && <View style={{ position: 'absolute', top: 2, left: '50%', marginLeft: 6, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: C.indigo, alignItems: 'center', justifyContent: 'center' }}><T w={800} z={12} c="#fff">{x.n > 99 ? '99+' : x.n}</T></View>}
              </Tap>); })}
          </View>
        </View>
      )}>
      {tabs.map((x) => <Tabs.Screen key={x.name} name={x.name} />)}
    </Tabs>
  );
}
