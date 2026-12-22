// `npm run local`: the whole of Vouch on this computer, with made-up people, no accounts and no cost.
// Then, in a second window: EXPO_PUBLIC_SUPABASE_URL=<the address below> EXPO_PUBLIC_SUPABASE_KEY=local npx expo start
import os from 'node:os';
import { startGate } from './gate.mjs';
import { seed } from './seed.mjs';
const lan = process.argv.includes('--phone'), ip = lan && Object.values(os.networkInterfaces()).flat().find((x) => x.family === 'IPv4' && !x.internal)?.address;
const g = await startGate({ host: ip || '127.0.0.1' });
await seed(g);
console.log(`Vouch is running at ${g.url}\n\nSign in with any of these, code 123456:\n  maya@example.test    dating, with a crew of three\n  alex@example.test    swiping for Maya (sam and jordan too)\n  theo@example.test    someone Maya's crew kissed\n\nNew email addresses work as well. Everything disappears when you stop it with Ctrl+C.${lan ? '\n\nOnly use --phone on a network you trust: every code is the same.' : '\nAdd --phone to reach it from a phone on the same wifi.'}`);
process.on('SIGINT', () => g.stop().then(() => process.exit(0)));
