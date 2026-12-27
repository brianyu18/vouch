export type Act = 'pass' | 'kiss' | 'date';
export type Src = 'contacts' | 'ig' | 'fb' | 'crew';
export interface Piece { id: string; kind: 'photo' | 'prompt'; path?: string; caption?: string; q?: string; a?: string; pos?: number }
export interface OnWhat { kind: 'photo' | 'prompt'; q?: string; a?: string }
export interface Mini { id: string; name: string; age: number; job?: string | null; photo?: string | null; q?: string | null; a?: string | null; here: boolean }
export interface Vouch { id: string; by: string; name: string; photo?: string | null; rel: string; years?: string | null; line: string; state?: 'waiting' | 'ok' }
export interface Web { nodes: { id: string; name: string; photo?: string | null }[]; edges: { a: string; b: string; src: Src; rel?: string | null; years?: string | null }[]; vouches: Vouch[]; can_ask?: string | null }
export interface Vote { who: string; name?: string; photo?: string | null; act: Act }
/** The crew’s vote on an Item?. Only ever sent to the dater and their crew. */
export interface CrewVote { id: number; by: string | null; live: boolean; called: boolean; need: number; mine: boolean | null; votes: { who: string; name: string; photo?: string | null; yes: boolean; line?: string | null }[] }
export interface Person {
  id: string; name: string; age: number; job?: string | null; goal?: string | null; habits: Record<string, string>; miles?: number | null; pieces: Piece[]; web: Web | null;
  i_know: boolean; asked: boolean; votes: Vote[]; mine?: Act | null; vote?: CrewVote | null; matched: boolean;
}
export interface Head {
  id: string; name: string; photo?: string | null; color: number; guest?: boolean; ends_at?: string | null; kiss: number; all: number | null; date: number; next: number; slice: number;
  hold?: boolean; hours?: number | null; mute?: boolean; rel?: string | null; years?: string | null;
}
export interface FeedItem {
  id: number; kind: 'msg' | 'stk' | 'ev' | 'card' | 'edit' | 'win' | 'sys' | 'vch' | 'call' | 'plan' | 'askk'; who: string | null; at: string; body?: string | null; state: string; data: Record<string, any>;
  target?: Mini; on?: OnWhat | null; back?: boolean; hid?: boolean; mine?: any; votes?: Vote[]; matched?: boolean; vote?: CrewVote | null; piece?: Piece; photo?: string;
  plan?: { match: string | null; at: string; check: string; place: string; told: string[]; state: 'set' | 'late' | 'home' };
}
export interface Mine { code: string; days: number; start: number; setup: boolean; until?: string | null; saved: number; joined: number; coming: number; full: boolean }
export interface Crew { dater: string; name: string; photo?: string | null; live: boolean; premium: boolean; mine: boolean; max: number; heads: Head[]; unread: number; feed: FeedItem[]; held?: number; picks?: number }
export interface Me {
  id: string; name: string; age: number; gender?: string | null; show_me: string; goal?: string | null; job?: string | null; smoking: string; drinking: string; drugs: string; lo: number; hi: number; miles: number; circle: 'First' | 'Only' | 'Any';
  dating: boolean; live: boolean; paused: boolean; hide_known: boolean; quiet: string[]; hidden: boolean; placed: boolean; photo?: string | null; premium: boolean; chosen?: string | null; chosen_name?: string | null; ig: boolean; contacts: boolean; pieces: Piece[];
}
export interface CrewRow { dater: string; name: string; photo?: string | null; live: boolean; pitched: boolean; guest: boolean; ends_at?: string | null; kiss: number; all: number; date: number; unread: number; held: number; edits: number }
export interface Home {
  me: Me | null; closed?: boolean; calls?: boolean; crews: CrewRow[]; invites: { dater: string; name: string; photo?: string | null }[]; asks: { dater: string; dater_name: string; subject: string; name: string; photo?: string | null }[];
  removed: string[]; vouches_waiting: number; crew_size: number; crew_unread: number; new_picks: number; new_texts: number;
}
export interface Side { match: string; state: 'new' | 'hold' | 'dumped' | 'open'; by: string | null; by_name: string | null; act: Act; on?: OnWhat | null; opener?: string | null; shared: boolean; person: Mini; votes: Vote[]; vote?: CrewVote | null; web?: Web | null; last?: { mine: boolean; body: string; at: string } | null; unread?: boolean; ring?: boolean }
export interface Ring { id: string; match: string; state: 'asked' | 'yes' | 'later' | 'no' | 'over' | 'done'; mine: boolean; later_at?: string | null; expires_at: string; started_at?: string | null; secs: number; here: number; i_keep: boolean; both_keep: boolean; other: string; name?: string; photo?: string | null }
export interface MatchState extends Omit<Side, 'ring'> { vouch?: { name: string } | null; texts: { id: number; mine: boolean | null; body: string; at: string }[]; ring?: Ring | null; rings_left: number; rings_all: number; plan?: { at: string; check: string; place: string; told: string[]; state: 'set' | 'late' | 'home' } | null }
