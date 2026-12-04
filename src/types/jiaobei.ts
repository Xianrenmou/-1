export type CastKind = 'sheng' | 'xiao' | 'yin';

export type DivinationMode = 'ask' | 'lot';

export interface CastRecord {
  a: boolean;
  b: boolean;
  kind: CastKind;
  time: number;
  stage?: 'ask-first' | 'ask-followup' | 'lot-permission' | 'lot-confirm';
  question?: string;
  lotNumber?: string;
}

export type AskFollowUpPhase = 'none' | 'choice' | 'editing' | 'ready' | 'done';

export interface AskSessionData {
  id?: string;
  question: string;
  followUp: string;
  followUpPhase?: AskFollowUpPhase;
  casts: CastRecord[];
  ended: boolean;
  endedAt?: number;
}

export type LotStep = 'ask-permission' | 'pick-lot' | 'confirm-lot' | 'ended';

export type LotLibraryId = 'builtin-jiazi' | 'custom';

export interface LotEntry {
  number: string;
  ganzhi?: string;
  title?: string;
  text: string;
  source?: string;
}

export interface LotLibraryData {
  id: LotLibraryId;
  name: string;
  source?: string;
  readOnly: boolean;
  items: LotEntry[];
}

export interface LockedLotSnapshot {
  libraryId: string;
  libraryName: string;
  librarySource?: string;
  number: string;
  ganzhi?: string;
  title?: string;
  text: string;
  entrySource?: string;
}

export interface LotSessionData {
  step: LotStep;
  currentLot: string;
  confirmStreak: number;
  confirmedLot: string;
  lastUnconfirmedLot: string;
  casts: CastRecord[];
  endReason?: 'permission-denied' | 'confirmed' | 'manual';
  lockedLot?: LockedLotSnapshot;
}

export interface SettingsData {
  motionEnabled: boolean;
  soundEnabled: boolean;
}

export type MotionSensorStatus =
  | 'disabled'
  | 'active'
  | 'needs-permission'
  | 'denied'
  | 'unsupported';

export const CAST_COPY: Record<CastKind, [string, string]> = {
  sheng: ['圣杯', '一平一凸'],
  xiao: ['笑杯', '两面平'],
  yin: ['阴杯', '两面凸'],
};

export function classifyCast(a: boolean, b: boolean): CastKind {
  if (a !== b) return 'sheng';
  return a ? 'xiao' : 'yin';
}
