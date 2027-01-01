// Voice on the web build: the browser's own.
export const RTC = typeof window !== 'undefined' && 'RTCPeerConnection' in window ? { Peer: window.RTCPeerConnection as any, media: () => navigator.mediaDevices.getUserMedia({ audio: true }) as Promise<any> } : null;
/** The browser needs an element to play the other voice through. */
export const play = (stream: any) => { const a = new Audio(); a.srcObject = stream; a.play().catch(() => {}); return () => { a.pause(); a.srcObject = null; }; };
