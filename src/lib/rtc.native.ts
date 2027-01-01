// Voice on the phone. Missing in Expo Go, where calls simply stay off.
let m: any = null;
try { m = require('react-native-webrtc'); } catch {}
export const RTC = m ? { Peer: m.RTCPeerConnection, media: () => m.mediaDevices.getUserMedia({ audio: true, video: false }) as Promise<any> } : null;
export const play = (_: any) => () => {}; // the phone plays it by itself
