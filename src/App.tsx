import { useCallback, useEffect, useRef, useState } from 'react';
import { CircleHelp, Settings } from 'lucide-react';
import { AgedBambooSlip } from './components/AgedBambooSlip';
import { LotCylinder } from './components/LotCylinder';
import { LotLibraryModal } from './components/LotLibraryModal';
import { LotSheetModal } from './components/LotSheetModal';
import { RulesModal } from './components/RulesModal';
import { SettingsModal } from './components/SettingsModal';
import {
  createLockedLotSnapshot,
  drawRandomPlayableLot,
  getPlayableLots,
  resolveActiveLibrary,
} from './config/lotPool';
import {
  CAST_COPY,
  type AskSessionData,
  type CastRecord,
  type DivinationMode,
  type LockedLotSnapshot,
  type LotEntry,
  type LotLibraryData,
  type LotLibraryId,
  type LotSessionData,
  type MotionSensorStatus,
  type SettingsData,
} from './types/jiaobei';
import {
  applyAskCast,
  applyLotCast,
  beginAskFollowUpEdit,
  canAskToss,
  canLotToss,
  confirmAskFollowUpEdit,
  createAskRoundId,
  createInitialAskSession,
  createInitialLotSession,
  endAskSession,
  endLotSession,
  finalizeAndSaveAskRecord,
  resolveAskFollowUpPhase,
  submitLotNumber,
} from './utils/divinationEngine';
import {
  isAudioUnlocked,
  isWebAudioSupported,
  playBambooRattleTick,
  playCylinderRimBrush,
  playSlipDeskTap,
  playWoodImpact,
  unlockAudioOnClick,
} from './utils/jiaobeiAudio';
import { flyBlocks } from './utils/jiaobeiFlight';
import { flyBambooSlip } from './utils/lotSlipFlight';

const MODE_KEY = 'dengxia-jiaobei-mode-v1';
const ASK_SESSION_KEY = 'dengxia-jiaobei-ask-v1';
const ASK_ARCHIVE_KEY = 'dengxia-jiaobei-ask-archive-v1';
const LEGACY_SESSION_KEY = 'dengxia-jiaobei-v1';
const LEGACY_ARCHIVE_KEY = 'dengxia-jiaobei-archive-v1';
const LOT_SESSION_KEY = 'dengxia-jiaobei-lot-v1';
const LOT_ARCHIVE_KEY = 'dengxia-jiaobei-lot-archive-v1';
const LOT_LIBRARY_ACTIVE_KEY = 'dengxia-jiaobei-lot-lib-active-v1';
const LOT_CUSTOM_LIBRARY_KEY = 'dengxia-jiaobei-lot-lib-custom-v1';
const SETTINGS_KEY = 'dengxia-jiaobei-settings-v1';

interface DeviceMotionConstructorWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

function loadMode(): DivinationMode {
  try {
    const raw = localStorage.getItem(MODE_KEY);
    return raw === 'lot' ? 'lot' : 'ask';
  } catch {
    return 'ask';
  }
}

function normalizeAskSession(
  parsed: Partial<AskSessionData> | null,
  options?: { preserveLegacyShape?: boolean },
): AskSessionData {
  if (!parsed) return createInitialAskSession();
  const casts = Array.isArray(parsed.casts) ? (parsed.casts as CastRecord[]) : [];
  const rawEnded = Boolean(parsed.ended);
  // Enforce ask-mode finality on load in case legacy v1 data had >1 casts without ended
  const firstKind = casts[0]?.kind;
  const mustBeEnded =
    rawEnded ||
    casts.length >= 2 ||
    (casts.length === 1 && firstKind !== undefined && firstKind !== 'xiao');

  const followUpPhase: AskSessionData['followUpPhase'] = mustBeEnded
    ? 'done'
    : casts.length === 0
      ? 'none'
      : parsed.followUpPhase === 'editing' ||
          parsed.followUpPhase === 'ready' ||
          parsed.followUpPhase === 'choice'
        ? parsed.followUpPhase
        : 'choice';

  const id =
    typeof parsed.id === 'string' && parsed.id
      ? parsed.id
      : options?.preserveLegacyShape
        ? undefined
        : casts.length > 0
          ? `ask_legacy_${casts[0]?.time ?? 0}`
          : createAskRoundId();

  return {
    ...(id ? { id } : {}),
    question: typeof parsed.question === 'string' ? parsed.question : '',
    followUp: typeof parsed.followUp === 'string' ? parsed.followUp : '',
    followUpPhase,
    casts: casts.slice(0, 2),
    ended: mustBeEnded,
    ...(typeof parsed.endedAt === 'number' ? { endedAt: parsed.endedAt } : {}),
  };
}

function loadAskSession(): AskSessionData {
  try {
    const raw = localStorage.getItem(ASK_SESSION_KEY) ?? localStorage.getItem(LEGACY_SESSION_KEY);
    if (!raw) return createInitialAskSession();
    return normalizeAskSession(JSON.parse(raw) as Partial<AskSessionData>);
  } catch {
    return createInitialAskSession();
  }
}

function loadAskArchives(): AskSessionData[] {
  try {
    const raw = localStorage.getItem(ASK_ARCHIVE_KEY) ?? localStorage.getItem(LEGACY_ARCHIVE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((item) =>
          normalizeAskSession(item as Partial<AskSessionData>, { preserveLegacyShape: true }),
        )
      : [];
  } catch {
    return [];
  }
}

function normalizeLockedLot(raw: unknown): LockedLotSnapshot | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<LockedLotSnapshot>;
  if (
    typeof obj.number !== 'string' ||
    typeof obj.text !== 'string' ||
    typeof obj.libraryName !== 'string' ||
    !obj.number.trim() ||
    !obj.text.trim()
  ) {
    return undefined;
  }
  return {
    libraryId: typeof obj.libraryId === 'string' ? obj.libraryId : 'custom',
    libraryName: obj.libraryName,
    librarySource: typeof obj.librarySource === 'string' ? obj.librarySource : undefined,
    number: obj.number,
    ganzhi: typeof obj.ganzhi === 'string' ? obj.ganzhi : undefined,
    title: typeof obj.title === 'string' ? obj.title : undefined,
    text: obj.text,
    entrySource: typeof obj.entrySource === 'string' ? obj.entrySource : undefined,
  };
}

function normalizeLotSession(parsed: Partial<LotSessionData> | null): LotSessionData {
  if (!parsed) return createInitialLotSession();
  const validSteps = ['ask-permission', 'pick-lot', 'confirm-lot', 'ended'] as const;
  let step = validSteps.includes(parsed.step as (typeof validSteps)[number])
    ? (parsed.step as LotSessionData['step'])
    : 'ask-permission';
  let currentLot = typeof parsed.currentLot === 'string' ? parsed.currentLot : '';
  let confirmStreak =
    typeof parsed.confirmStreak === 'number' && parsed.confirmStreak >= 0
      ? Math.min(3, parsed.confirmStreak)
      : 0;
  let lockedLot = normalizeLockedLot(parsed.lockedLot);

  if (step === 'confirm-lot' && !currentLot) {
    step = 'pick-lot';
    confirmStreak = 0;
    lockedLot = undefined;
  }

  return {
    step,
    currentLot,
    confirmStreak,
    confirmedLot: typeof parsed.confirmedLot === 'string' ? parsed.confirmedLot : '',
    lastUnconfirmedLot:
      typeof parsed.lastUnconfirmedLot === 'string' ? parsed.lastUnconfirmedLot : '',
    casts: Array.isArray(parsed.casts) ? (parsed.casts as CastRecord[]) : [],
    endReason: parsed.endReason,
    lockedLot,
  };
}

function loadLotSession(): LotSessionData {
  try {
    const raw = localStorage.getItem(LOT_SESSION_KEY);
    if (!raw) return createInitialLotSession();
    return normalizeLotSession(JSON.parse(raw) as Partial<LotSessionData>);
  } catch {
    return createInitialLotSession();
  }
}

function loadLotArchives(): LotSessionData[] {
  try {
    const raw = localStorage.getItem(LOT_ARCHIVE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((item) => normalizeLotSession(item as Partial<LotSessionData>))
      : [];
  } catch {
    return [];
  }
}

function loadActiveLibraryId(): LotLibraryId {
  try {
    const raw = localStorage.getItem(LOT_LIBRARY_ACTIVE_KEY);
    return raw === 'custom' ? 'custom' : 'builtin-jiazi';
  } catch {
    return 'builtin-jiazi';
  }
}

function loadCustomLibrary(): LotLibraryData | null {
  try {
    const raw = localStorage.getItem(LOT_CUSTOM_LIBRARY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LotLibraryData>;
    if (!parsed || typeof parsed !== 'object') return null;
    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    const items: LotEntry[] = rawItems
      .filter((item): item is LotEntry => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        number: typeof item.number === 'string' ? item.number : '',
        ...(typeof item.ganzhi === 'string' && item.ganzhi ? { ganzhi: item.ganzhi } : {}),
        ...(typeof item.title === 'string' && item.title ? { title: item.title } : {}),
        text: typeof item.text === 'string' ? item.text : '',
        ...(typeof item.source === 'string' && item.source ? { source: item.source } : {}),
      }));
    return {
      id: 'custom',
      name: typeof parsed.name === 'string' && parsed.name ? parsed.name : '我的签库',
      source: typeof parsed.source === 'string' ? parsed.source : '',
      readOnly: false,
      items,
    };
  } catch {
    return null;
  }
}

function loadSettings(): SettingsData {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { motionEnabled: true, soundEnabled: true };
    const parsed = JSON.parse(raw) as Partial<SettingsData>;
    return {
      motionEnabled: typeof parsed.motionEnabled === 'boolean' ? parsed.motionEnabled : true,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
    };
  } catch {
    return { motionEnabled: true, soundEnabled: true };
  }
}

function saveJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function getMotionRequestPermission() {
  if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
    return undefined;
  }
  return (window.DeviceMotionEvent as unknown as DeviceMotionConstructorWithPermission)
    .requestPermission;
}

export default function App() {
  const [mode, setMode] = useState<DivinationMode>(loadMode);
  const [askSession, setAskSession] = useState<AskSessionData>(loadAskSession);
  const [askArchives, setAskArchives] = useState<AskSessionData[]>(loadAskArchives);
  const [lotSession, setLotSession] = useState<LotSessionData>(loadLotSession);
  const [lotArchives, setLotArchives] = useState<LotSessionData[]>(loadLotArchives);
  const [activeLibraryId, setActiveLibraryId] = useState<LotLibraryId>(loadActiveLibraryId);
  const [customLibrary, setCustomLibrary] = useState<LotLibraryData | null>(loadCustomLibrary);
  const [settings, setSettings] = useState<SettingsData>(loadSettings);
  const [busy, setBusy] = useState(false);
  const [drawingLot, setDrawingLot] = useState(false);
  const [cylinderStage, setCylinderStage] = useState<
    'hidden' | 'entering' | 'fading-in' | 'shaking' | 'leaving'
  >('hidden');
  const [rulesOpen, setRulesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [lotSheetOpen, setLotSheetOpen] = useState(false);
  const [viewingArchiveLot, setViewingArchiveLot] = useState<LockedLotSnapshot | null>(null);
  const [isPageHidden, setIsPageHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false,
  );
  const [sensorStatus, setSensorStatus] = useState<MotionSensorStatus>(() => {
    if (!loadSettings().motionEnabled) return 'disabled';
    if (typeof window === 'undefined') return 'unsupported';
    if (!window.isSecureContext || !('DeviceMotionEvent' in window)) return 'unsupported';
    const requestPermission = getMotionRequestPermission();
    return typeof requestPermission === 'function' ? 'needs-permission' : 'active';
  });

  const [audioSupported] = useState(isWebAudioSupported);
  const [audioUnlocked, setAudioUnlocked] = useState(isAudioUnlocked);
  const [isEditingInput, setIsEditingInput] = useState(false);

  const questionInputRef = useRef<HTMLInputElement | null>(null);
  const followUpInputRef = useRef<HTMLInputElement | null>(null);
  const cupRefs = useRef<[HTMLSpanElement | null, HTMLSpanElement | null]>([null, null]);
  const cylinderRef = useRef<HTMLDivElement | null>(null);
  const slipTargetRef = useRef<HTMLDivElement | null>(null);
  const cancelFlightRef = useRef<(() => void) | null>(null);
  const cancelSlipFlightRef = useRef<(() => void) | null>(null);
  const drawEnterTimerRef = useRef<number | null>(null);
  const drawLeaveTimerRef = useRef<number | null>(null);
  const drawEnterRafRef = useRef<number | null>(null);
  const drawEnterRaf2Ref = useRef<number | null>(null);
  const isTossingRef = useRef(false);
  const isDrawingRef = useRef(false);
  const preTossAskRef = useRef<AskSessionData | null>(null);
  const preTossLotRef = useRef<LotSessionData | null>(null);
  const pendingConfirmAutoOpenRef = useRef(false);
  const lastStrongRef = useRef(0);
  const cooldownUntilRef = useRef(0);
  const prevGravityRef = useRef<{ x: number; y: number; z: number } | null>(null);
  const soundEnabledRef = useRef(settings.soundEnabled);
  const askArchivesRef = useRef(askArchives);

  useEffect(() => {
    askArchivesRef.current = askArchives;
  }, [askArchives]);

  useEffect(() => {
    soundEnabledRef.current = settings.soundEnabled;
  }, [settings.soundEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      // Ignore storage error
    }
  }, [mode]);

  useEffect(() => {
    saveJson(ASK_SESSION_KEY, askSession);
  }, [askSession]);

  useEffect(() => {
    saveJson(LOT_SESSION_KEY, lotSession);
  }, [lotSession]);

  useEffect(() => {
    saveJson(LOT_ARCHIVE_KEY, lotArchives);
  }, [lotArchives]);

  useEffect(() => {
    try {
      localStorage.setItem(LOT_LIBRARY_ACTIVE_KEY, activeLibraryId);
    } catch {
      // Ignore storage error
    }
  }, [activeLibraryId]);

  useEffect(() => {
    if (customLibrary) {
      saveJson(LOT_CUSTOM_LIBRARY_KEY, customLibrary);
    }
  }, [customLibrary]);

  useEffect(() => {
    saveJson(SETTINGS_KEY, settings);
  }, [settings]);

  useEffect(() => {
    const handleVisibility = () => {
      setIsPageHidden(document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    return () => {
      cancelFlightRef.current?.();
      cancelSlipFlightRef.current?.();
      if (drawEnterRafRef.current != null) cancelAnimationFrame(drawEnterRafRef.current);
      if (drawEnterRaf2Ref.current != null) cancelAnimationFrame(drawEnterRaf2Ref.current);
      if (drawEnterTimerRef.current != null) window.clearTimeout(drawEnterTimerRef.current);
      if (drawLeaveTimerRef.current != null) window.clearTimeout(drawLeaveTimerRef.current);
    };
  }, []);

  // Enable Web Audio on the user's first click when sound is on;
  // prior shake-to-toss throws proceed normally while muted.
  useEffect(() => {
    if (!settings.soundEnabled || !audioSupported || audioUnlocked) return;

    const handleFirstClick = () => {
      void unlockAudioOnClick().then((running) => {
        if (running) {
          setAudioUnlocked(true);
        }
      });
    };

    window.addEventListener('click', handleFirstClick, { capture: true, passive: true });
    return () => {
      window.removeEventListener('click', handleFirstClick, { capture: true });
    };
  }, [settings.soundEnabled, audioSupported, audioUnlocked]);

  // Attempt automatic motion activation on entry if enabled by default
  useEffect(() => {
    if (!settings.motionEnabled) {
      setSensorStatus('disabled');
      return;
    }
    if (!window.isSecureContext || !('DeviceMotionEvent' in window)) {
      setSensorStatus('unsupported');
      return;
    }

    const requestPermission = getMotionRequestPermission();
    if (typeof requestPermission !== 'function') {
      setSensorStatus('active');
      return;
    }

    let cancelled = false;
    Promise.resolve()
      .then(() => requestPermission.call(window.DeviceMotionEvent))
      .then((result) => {
        if (cancelled) return;
        setSensorStatus(result === 'granted' ? 'active' : 'denied');
      })
      .catch(() => {
        if (cancelled) return;
        setSensorStatus('needs-permission');
      });

    return () => {
      cancelled = true;
    };
  }, [settings.motionEnabled]);

  const requestMotionPermission = useCallback(async () => {
    if (!window.isSecureContext || !('DeviceMotionEvent' in window)) {
      setSensorStatus('unsupported');
      return;
    }
    const requestPermission = getMotionRequestPermission();
    if (typeof requestPermission !== 'function') {
      setSensorStatus('active');
      return;
    }
    try {
      const result = await requestPermission.call(window.DeviceMotionEvent);
      setSensorStatus(result === 'granted' ? 'active' : 'denied');
    } catch {
      setSensorStatus('denied');
    }
  }, []);

  const toggleMotionSetting = useCallback(async () => {
    if (settings.motionEnabled) {
      setSettings((prev) => ({ ...prev, motionEnabled: false }));
      setSensorStatus('disabled');
      return;
    }

    setSettings((prev) => ({ ...prev, motionEnabled: true }));

    if (!window.isSecureContext || !('DeviceMotionEvent' in window)) {
      setSensorStatus('unsupported');
      return;
    }

    const requestPermission = getMotionRequestPermission();
    if (typeof requestPermission === 'function') {
      try {
        const result = await requestPermission.call(window.DeviceMotionEvent);
        setSensorStatus(result === 'granted' ? 'active' : 'denied');
      } catch {
        setSensorStatus('needs-permission');
      }
    } else {
      setSensorStatus('active');
    }
  }, [settings.motionEnabled]);

  const toggleSoundSetting = useCallback(async () => {
    if (settings.soundEnabled) {
      setSettings((prev) => ({ ...prev, soundEnabled: false }));
      return;
    }

    setSettings((prev) => ({ ...prev, soundEnabled: true }));
    const running = await unlockAudioOnClick();
    if (running) {
      setAudioUnlocked(true);
    }
  }, [settings.soundEnabled]);

  const canTossActiveMode =
    mode === 'ask' ? canAskToss(askSession) : canLotToss(lotSession);

  /*
   * 给 Codex：接入闲人机
   * 1. 从哪里接：
   *    - 一轮问事结束后生成并保存记录集中在本函数 commitCompletedAskRecord(completedSession)
   *      （底层调用 src/utils/divinationEngine.ts 的 finalizeAndSaveAskRecord）。
   *    - 它在以下三个时机运行：首掷为圣筊/阴筊立刻结束时、首掷笑筊补问第二掷结束时、
   *      以及首掷笑筊后点击「结束这次」时（并由「换个问题」幂等兜底）；未掷过则不会保存。
   *    - 本轮唯一编号字段为 record.id（同时写入 endedAt 与按顺序排列的 casts）。
   *    - 首掷笑筊、补问后圣筊的完整假数据示例（与实际字段完全一致）：
   *      {
   *        "id": "ask_1764835200000_k8m2p1",
   *        "question": "明天上午去签合同顺利吗",
   *        "followUp": "如果改约下午三点再签呢",
   *        "followUpPhase": "done",
   *        "casts": [
   *          {
   *            "a": true,
   *            "b": true,
   *            "kind": "xiao",
   *            "time": 1764835212400,
   *            "stage": "ask-first",
   *            "question": "明天上午去签合同顺利吗"
   *          },
   *          {
   *            "a": true,
   *            "b": false,
   *            "kind": "sheng",
   *            "time": 1764835248900,
   *            "stage": "ask-followup",
   *            "question": "如果改约下午三点再签呢"
   *          }
   *        ],
   *        "ended": true,
   *        "endedAt": 1764835248900
   *      }
   * 2. 以后怎么进聊天：
   *    - 由闲人机在发起问事时绑定角色 ID 与会话 ID，不按结束时正在打开的聊天归属。
   *    - 在本函数内按 record.id 去重后，往当初绑定的原聊天插入一张「掷筊」记录卡，
   *      来源标为「掷筊」，不伪装成用户消息或角色台词，也不默认批量导入独立页面里的旧记录。
   * 3. 以后怎么进记忆：
   *    - 让现有记忆总结能读取这张记录卡，按普通聊天的标准判断值不值得长期记。
   *    - 需要记时保留问题原文（没写则留空）、结果（圣筊/笑筊/阴筊）、时间（endedAt）和来源（掷筊）；
   *    - 没写的问题不要补猜，笑筊不算同意，针对当下的结果不自动变成永久设定；
   *      不为此额外调用 AI，也不触发 AI 或字卡回复。
   */
  const commitCompletedAskRecord = useCallback((completedSession: AskSessionData): AskSessionData => {
    const result = finalizeAndSaveAskRecord(completedSession, askArchivesRef.current);
    if (result.saved) {
      askArchivesRef.current = result.archives;
      saveJson(ASK_ARCHIVE_KEY, result.archives);
      setAskArchives(result.archives);
    }
    return result.record;
  }, []);

  const toss = useCallback(() => {
    if (isTossingRef.current || isDrawingRef.current || busy || drawingLot) return;
    if (mode === 'ask' && !canAskToss(askSession)) return;
    if (mode === 'lot' && !canLotToss(lotSession)) return;

    if (
      typeof document !== 'undefined' &&
      document.activeElement instanceof HTMLElement &&
      document.activeElement.tagName === 'INPUT'
    ) {
      document.activeElement.blur();
    }
    setIsEditingInput(false);

    isTossingRef.current = true;
    setBusy(true);
    lastStrongRef.current = 0;
    prevGravityRef.current = null;

    const a = Math.random() < 0.5;
    const b = Math.random() < 0.5;
    const now = Date.now();

    if (mode === 'ask') {
      preTossAskRef.current = askSession;
      preTossLotRef.current = null;
      pendingConfirmAutoOpenRef.current = false;
      const castApplied = applyAskCast(askSession, a, b, now);
      const finalAskSession = castApplied.ended
        ? commitCompletedAskRecord(castApplied)
        : castApplied;
      saveJson(ASK_SESSION_KEY, finalAskSession);
      setAskSession(finalAskSession);
    } else {
      preTossLotRef.current = lotSession;
      preTossAskRef.current = null;
      const nextLotSession = applyLotCast(lotSession, a, b, now);
      pendingConfirmAutoOpenRef.current =
        nextLotSession.step === 'ended' &&
        nextLotSession.endReason === 'confirmed' &&
        Boolean(nextLotSession.lockedLot);
      saveJson(LOT_SESSION_KEY, nextLotSession);
      setLotSession(nextLotSession);
    }

    cancelFlightRef.current?.();
    cancelFlightRef.current = flyBlocks(
      cupRefs.current,
      a,
      b,
      () => {
        cancelFlightRef.current = null;
        isTossingRef.current = false;
        preTossAskRef.current = null;
        preTossLotRef.current = null;
        cooldownUntilRef.current = performance.now() + 950;
        setBusy(false);
        if (pendingConfirmAutoOpenRef.current) {
          pendingConfirmAutoOpenRef.current = false;
          setLotSheetOpen(true);
        }
      },
      {
        onImpact: (index, isSecondaryBounce) => {
          if (!soundEnabledRef.current) return;
          playWoodImpact(index, isSecondaryBounce ? 0.24 : 1);
        },
      },
    );
  }, [busy, drawingLot, mode, askSession, lotSession, commitCompletedAskRecord]);

  const tossRef = useRef(toss);
  useEffect(() => {
    tossRef.current = toss;
  }, [toss]);

  // Keep motion sensing armed ONLY when active mode allows a toss and no input is being edited
  useEffect(() => {
    const canListen =
      settings.motionEnabled &&
      sensorStatus === 'active' &&
      !busy &&
      !drawingLot &&
      !isEditingInput &&
      canTossActiveMode &&
      !rulesOpen &&
      !settingsOpen &&
      !libraryOpen &&
      !lotSheetOpen &&
      !viewingArchiveLot &&
      !isPageHidden;

    if (!canListen) {
      lastStrongRef.current = 0;
      prevGravityRef.current = null;
      return;
    }

    const onMotion = (event: DeviceMotionEvent) => {
      if (isTossingRef.current || isDrawingRef.current) return;
      const now = performance.now();
      if (now < cooldownUntilRef.current) return;

      let strong = false;
      const linear = event.acceleration;
      if (linear && linear.x != null && linear.y != null && linear.z != null) {
        strong = Math.hypot(linear.x, linear.y, linear.z) >= 9;
      } else {
        const withGravity = event.accelerationIncludingGravity;
        if (
          withGravity &&
          withGravity.x != null &&
          withGravity.y != null &&
          withGravity.z != null
        ) {
          const prev = prevGravityRef.current;
          if (prev) {
            const delta = Math.hypot(
              withGravity.x - prev.x,
              withGravity.y - prev.y,
              withGravity.z - prev.z,
            );
            strong = delta >= 11;
          }
          prevGravityRef.current = {
            x: withGravity.x,
            y: withGravity.y,
            z: withGravity.z,
          };
        }
      }

      if (!strong) return;

      if (lastStrongRef.current && now - lastStrongRef.current < 420) {
        lastStrongRef.current = 0;
        tossRef.current();
        return;
      }
      lastStrongRef.current = now;
    };

    window.addEventListener('devicemotion', onMotion, { passive: true });
    return () => {
      window.removeEventListener('devicemotion', onMotion);
    };
  }, [
    settings.motionEnabled,
    sensorStatus,
    busy,
    drawingLot,
    isEditingInput,
    canTossActiveMode,
    rulesOpen,
    settingsOpen,
    libraryOpen,
    lotSheetOpen,
    viewingArchiveLot,
    isPageHidden,
  ]);

  const unlockIfSoundEnabled = () => {
    if (settings.soundEnabled) {
      void unlockAudioOnClick().then((running) => {
        if (running) {
          setAudioUnlocked(true);
        }
      });
    }
  };

  const handleAskPrimaryAction = () => {
    unlockIfSoundEnabled();
    if (isTossingRef.current || isDrawingRef.current || busy || drawingLot) return;

    if (askSession.ended) {
      commitCompletedAskRecord(askSession);
      const nextFresh = createInitialAskSession();
      saveJson(ASK_SESSION_KEY, nextFresh);
      setAskSession(nextFresh);
      return;
    }

    const phase = resolveAskFollowUpPhase(askSession);
    if (phase === 'choice') {
      setAskSession((prev) => beginAskFollowUpEdit(prev));
      requestAnimationFrame(() => {
        followUpInputRef.current?.focus();
      });
      return;
    }

    if (phase === 'editing') {
      if (
        typeof document !== 'undefined' &&
        document.activeElement instanceof HTMLElement &&
        document.activeElement.tagName === 'INPUT'
      ) {
        document.activeElement.blur();
      }
      setIsEditingInput(false);
      setAskSession((prev) => confirmAskFollowUpEdit(prev));
      return;
    }

    toss();
  };

  const handleAskEnd = () => {
    if (isTossingRef.current || busy || askSession.ended || askSession.casts.length === 0) {
      return;
    }
    setIsEditingInput(false);
    const endedSession = endAskSession(askSession, Date.now());
    const savedOrNormalized = commitCompletedAskRecord(endedSession);
    saveJson(ASK_SESSION_KEY, savedOrNormalized);
    setAskSession(savedOrNormalized);
  };

  const clearDrawAnimationTimers = () => {
    cancelSlipFlightRef.current?.();
    cancelSlipFlightRef.current = null;
    if (drawEnterRafRef.current != null) {
      cancelAnimationFrame(drawEnterRafRef.current);
      drawEnterRafRef.current = null;
    }
    if (drawEnterRaf2Ref.current != null) {
      cancelAnimationFrame(drawEnterRaf2Ref.current);
      drawEnterRaf2Ref.current = null;
    }
    if (drawEnterTimerRef.current != null) {
      window.clearTimeout(drawEnterTimerRef.current);
      drawEnterTimerRef.current = null;
    }
    if (drawLeaveTimerRef.current != null) {
      window.clearTimeout(drawLeaveTimerRef.current);
      drawLeaveTimerRef.current = null;
    }
  };

  const activeLibrary = resolveActiveLibrary(activeLibraryId, customLibrary);
  const activePlayableLots = getPlayableLots(activeLibrary);

  const handleDrawLot = () => {
    unlockIfSoundEnabled();
    if (
      isTossingRef.current ||
      isDrawingRef.current ||
      busy ||
      drawingLot ||
      lotSession.step !== 'pick-lot'
    ) {
      return;
    }

    const pickedEntry = drawRandomPlayableLot(activeLibrary);
    if (!pickedEntry) return;

    isDrawingRef.current = true;
    const lockedSnapshot = createLockedLotSnapshot(activeLibrary, pickedEntry);
    const nextSession = submitLotNumber(lotSession, pickedEntry.number, lockedSnapshot);
    // Commit synchronously so a page refresh mid-draw keeps the exact drawn lot & locked text without re-rolling
    saveJson(LOT_SESSION_KEY, nextSession);
    setLotSession(nextSession);

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      clearDrawAnimationTimers();
      isDrawingRef.current = false;
      setCylinderStage('hidden');
      return;
    }

    clearDrawAnimationTimers();
    setDrawingLot(true);
    setCylinderStage('entering');

    // Commit initial opacity:0 frame, then fade cylinder in cleanly (~190ms) before shaking & drawing
    drawEnterRafRef.current = requestAnimationFrame(() => {
      drawEnterRafRef.current = null;
      drawEnterRaf2Ref.current = requestAnimationFrame(() => {
        drawEnterRaf2Ref.current = null;
        setCylinderStage('fading-in');
        drawEnterTimerRef.current = window.setTimeout(() => {
          drawEnterTimerRef.current = null;
          setCylinderStage('shaking');
          cancelSlipFlightRef.current = flyBambooSlip(
            cylinderRef.current,
            slipTargetRef.current,
            () => {
              cancelSlipFlightRef.current = null;
              isDrawingRef.current = false;
              setDrawingLot(false);
              setCylinderStage('leaving');
              drawLeaveTimerRef.current = window.setTimeout(() => {
                drawLeaveTimerRef.current = null;
                setCylinderStage('hidden');
              }, 220);
            },
            {
              onCue: (cue, intensity) => {
                if (!soundEnabledRef.current) return;
                switch (cue) {
                  case 'rattle':
                    playBambooRattleTick(intensity);
                    break;
                  case 'brush':
                    playCylinderRimBrush();
                    break;
                  case 'land':
                  case 'bounce':
                    playSlipDeskTap(intensity);
                    break;
                }
              },
            },
          );
        }, 190);
      });
    });
  };

  const handleLotPrimaryAction = () => {
    unlockIfSoundEnabled();
    if (isTossingRef.current || isDrawingRef.current || busy || drawingLot) return;

    if (lotSession.step === 'ended') {
      clearDrawAnimationTimers();
      pendingConfirmAutoOpenRef.current = false;
      setCylinderStage('hidden');
      setLotSheetOpen(false);
      if (lotSession.casts.length > 0 || lotSession.confirmedLot) {
        setLotArchives((prev) => [...prev, lotSession]);
      }
      setLotSession(createInitialLotSession());
      return;
    }

    if (lotSession.step === 'pick-lot') {
      if (activePlayableLots.length === 0) {
        setLibraryOpen(true);
        return;
      }
      handleDrawLot();
      return;
    }

    toss();
  };

  const handleLotEnd = () => {
    if (
      isTossingRef.current ||
      isDrawingRef.current ||
      busy ||
      drawingLot ||
      lotSession.step === 'ended'
    ) {
      return;
    }
    clearDrawAnimationTimers();
    isDrawingRef.current = false;
    pendingConfirmAutoOpenRef.current = false;
    setCylinderStage('hidden');
    setLotSheetOpen(false);
    setLotSession((prev) => endLotSession(prev));
  };

  const handleSwitchMode = (nextMode: DivinationMode) => {
    if (
      isTossingRef.current ||
      isDrawingRef.current ||
      busy ||
      drawingLot ||
      nextMode === mode
    ) {
      return;
    }
    clearDrawAnimationTimers();
    setIsEditingInput(false);
    setCylinderStage('hidden');
    setLotSheetOpen(false);
    setMode(nextMode);
  };

  const displayAskSession =
    busy && preTossAskRef.current ? preTossAskRef.current : askSession;
  const displayLotSession =
    busy && preTossLotRef.current ? preTossLotRef.current : lotSession;
  const askFollowUpPhase = resolveAskFollowUpPhase(displayAskSession);

  const activeCasts =
    mode === 'ask' ? displayAskSession.casts : displayLotSession.casts;
  const lastCast = activeCasts.length > 0 ? activeCasts[activeCasts.length - 1] : undefined;

  // Compute serene status display for the active mode
  const resultLabel = (() => {
    if (busy) return '筊杯落定后揭示';
    if (mode === 'lot' && drawingLot) return '竹签落定后揭示';

    if (mode === 'ask') {
      if (displayAskSession.casts.length === 0) {
        return displayAskSession.ended ? '本次问事已结束' : '静候一掷';
      }
      const latest = displayAskSession.casts[displayAskSession.casts.length - 1];
      const base = `${CAST_COPY[latest.kind][0]} · ${CAST_COPY[latest.kind][1]}`;
      if (!displayAskSession.ended && latest.kind === 'xiao') {
        if (askFollowUpPhase === 'editing') {
          return `${base} · 补充后点确认，再补掷一次`;
        }
        if (askFollowUpPhase === 'ready') {
          return `${base} · 已确认补充，可再掷一次`;
        }
        return `${base} · 这次没有明确答复。`;
      }
      const verdict =
        latest.kind === 'sheng'
          ? '可以。'
          : latest.kind === 'yin'
            ? '不可以。'
            : '这次没有明确答复。';
      return `${base} · ${verdict}`;
    }

    // Lot mode
    switch (displayLotSession.step) {
      case 'ask-permission':
        return '可以求一支签吗？';
      case 'pick-lot':
        if (displayLotSession.lastUnconfirmedLot) {
          return '这支签未确认';
        }
        return '圣杯 · 请从签筒抽一支';
      case 'confirm-lot':
        return `是第 ${displayLotSession.currentLot} 签吗？`;
      case 'ended':
        if (displayLotSession.endReason === 'confirmed' && displayLotSession.confirmedLot) {
          return `已确认第 ${displayLotSession.confirmedLot} 签`;
        }
        if (displayLotSession.endReason === 'permission-denied' && lastCast) {
          return `${CAST_COPY[lastCast.kind][0]} · ${CAST_COPY[lastCast.kind][1]} · 本次结束`;
        }
        return '本次求签已结束';
    }
  })();

  const isCurrentModeEnded =
    mode === 'ask' ? displayAskSession.ended : displayLotSession.step === 'ended';

  const primaryButtonText = (() => {
    if (mode === 'ask') {
      if (displayAskSession.ended) return '换个问题';
      if (askFollowUpPhase === 'choice') return '补充后再问';
      if (askFollowUpPhase === 'editing') return '确认补充';
      if (askFollowUpPhase === 'ready') return '再问一次';
      return '掷筊';
    }
    if (drawingLot) return '抽签中…';
    switch (displayLotSession.step) {
      case 'ask-permission':
      case 'confirm-lot':
        return '掷筊';
      case 'pick-lot':
        return activePlayableLots.length === 0 ? '前往签库' : '抽一支';
      case 'ended':
        return '开始新的求签';
    }
  })();

  const primaryButtonDisabled = busy || drawingLot;

  const showEndButton =
    mode === 'ask'
      ? displayAskSession.casts.length > 0 && !displayAskSession.ended
      : displayLotSession.step !== 'ended';

  const endButtonText = mode === 'ask' ? '结束这次' : '结束求签';

  const settledSlipLotNumber =
    mode === 'lot' && !drawingLot
      ? displayLotSession.step === 'confirm-lot'
        ? displayLotSession.currentLot
        : displayLotSession.step === 'ended' && displayLotSession.endReason === 'confirmed'
          ? displayLotSession.confirmedLot
          : ''
      : '';

  // Only unlock & allow viewing locked lot text strictly after 3rd sheng confirmation settles
  const confirmedLotEntry: LockedLotSnapshot | null =
    mode === 'lot' &&
    !busy &&
    !drawingLot &&
    displayLotSession.step === 'ended' &&
    displayLotSession.endReason === 'confirmed' &&
    displayLotSession.lockedLot
      ? displayLotSession.lockedLot
      : null;

  const compactMotionHint = (() => {
    if (isCurrentModeEnded) return '';
    if (!settings.motionEnabled || sensorStatus === 'disabled') {
      return '晃动掷筊已关闭';
    }
    switch (sensorStatus) {
      case 'active':
        return '晃动掷筊已开启';
      case 'denied':
        return '体感未授权';
      case 'unsupported':
        return '当前设备不支持体感';
      case 'needs-permission':
        return '';
    }
  })();

  return (
    <>
      <main className="shrine-shell">
        <div className="chamber-bg">
          <header className="shrine-header">
            <span className="font-shrine-serif flex items-center gap-[0.6rem] text-[0.94rem] tracking-[0.18em] text-[#e6c9a1]">
              <i className="shrine-diamond" aria-hidden="true" />
              灯下小祠
            </span>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setRulesOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={rulesOpen}
                aria-controls="rules-dialog"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-md px-2 text-[0.82rem] tracking-[0.08em] whitespace-nowrap text-[#e3c4a4] transition-colors hover:bg-[#241a15]/75 hover:text-[#fff0d5]"
              >
                <CircleHelp className="h-4 w-4" aria-hidden="true" />
                规则
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={settingsOpen}
                aria-controls="settings-dialog"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-md px-2 text-[0.82rem] tracking-[0.08em] whitespace-nowrap text-[#e3c4a4] transition-colors hover:bg-[#241a15]/75 hover:text-[#fff0d5]"
              >
                <Settings className="h-4 w-4" aria-hidden="true" />
                设置
              </button>
            </div>
          </header>

          <nav
            aria-label="请示模式"
            role="tablist"
            className="mt-1 grid grid-cols-2 border-b border-[#b7a37a]/20"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'ask'}
              disabled={busy || drawingLot}
              onClick={() => handleSwitchMode('ask')}
              className={`min-h-[44px] border-b-2 text-[0.86rem] tracking-[0.16em] whitespace-nowrap transition-colors ${
                mode === 'ask'
                  ? 'border-[#d99a71] font-medium text-[#f3ddbe]'
                  : 'border-transparent text-[#bca68c] hover:text-[#e6c9a1]'
              }`}
            >
              问事
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'lot'}
              disabled={busy || drawingLot}
              onClick={() => handleSwitchMode('lot')}
              className={`min-h-[44px] border-b-2 text-[0.86rem] tracking-[0.16em] whitespace-nowrap transition-colors ${
                mode === 'lot'
                  ? 'border-[#d99a71] font-medium text-[#f3ddbe]'
                  : 'border-transparent text-[#bca68c] hover:text-[#e6c9a1]'
              }`}
            >
              求签
            </button>
          </nav>

          <section className="my-[1.35rem] mb-[1.25rem] text-center">
            <p className="m-0 text-[0.8rem] tracking-[0.27em] text-[#e2ad7b]">一室灯火</p>
            <h1 className="font-shrine-serif mt-[0.38rem] mb-[0.45rem] pl-[0.12em] text-[clamp(2rem,9vw,3.05rem)] leading-[1.24] font-medium tracking-[0.13em] text-[#fff0d5] drop-shadow-[0_4px_14px_rgba(0,0,0,0.73)]">
              灯下请示
            </h1>
            <p className="m-0 text-[0.9rem] text-[#edcfac]">案前一息，心中一问。</p>
          </section>

          {mode === 'ask' ? (
            askFollowUpPhase === 'editing' || askFollowUpPhase === 'ready' ? (
              <div>
                <label
                  className="mb-[0.38rem] block text-[0.88rem] text-[#f3ddbe] drop-shadow-[0_1px_4px_rgba(0,0,0,1)]"
                  htmlFor="ask-followup"
                >
                  补充说明
                  <span className="ml-[0.45rem] text-[0.8rem] text-[#e5c7a6]">
                    {askFollowUpPhase === 'editing'
                      ? '可留空，确认后补掷一次'
                      : '已确认，可再掷一次'}
                  </span>
                </label>
                <input
                  ref={followUpInputRef}
                  id="ask-followup"
                  maxLength={140}
                  value={displayAskSession.followUp}
                  disabled={askFollowUpPhase === 'ready' || busy}
                  onFocus={() => setIsEditingInput(true)}
                  onBlur={() => setIsEditingInput(false)}
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    setAskSession((prev) => ({ ...prev, followUp: nextValue }));
                  }}
                  placeholder={
                    askFollowUpPhase === 'ready'
                      ? '未写下问题'
                      : displayAskSession.question
                        ? `针对「${displayAskSession.question}」补充说明`
                        : '补充想再问的事（可留空）'
                  }
                  className="min-h-[44px] w-full rounded-[0.4rem] border border-[#c29766]/56 bg-[#160e0b]/86 px-[0.8rem] py-[0.72rem] text-[#f9e9d2] placeholder:text-[#cbb195] disabled:text-[#ebdcc2] disabled:opacity-100"
                />
              </div>
            ) : (
              <div>
                <label
                  className="mb-[0.38rem] block text-[0.88rem] text-[#f3ddbe] drop-shadow-[0_1px_4px_rgba(0,0,0,1)]"
                  htmlFor="question"
                >
                  这一次想问
                  <span className="ml-[0.45rem] text-[0.8rem] text-[#e5c7a6]">
                    {displayAskSession.casts.length === 0 ? '可留空默念' : '已定此问'}
                  </span>
                </label>
                <input
                  ref={questionInputRef}
                  id="question"
                  maxLength={140}
                  value={displayAskSession.question}
                  disabled={displayAskSession.casts.length > 0 || displayAskSession.ended}
                  onFocus={() => setIsEditingInput(true)}
                  onBlur={() => setIsEditingInput(false)}
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    setAskSession((prev) => ({ ...prev, question: nextValue }));
                  }}
                  placeholder={
                    displayAskSession.casts.length > 0 ? '未写下问题' : '在此写下想问的事'
                  }
                  className="min-h-[44px] w-full rounded-[0.4rem] border border-[#c29766]/56 bg-[#160e0b]/86 px-[0.8rem] py-[0.72rem] text-[#f9e9d2] placeholder:text-[#cbb195] disabled:text-[#ebdcc2] disabled:opacity-100"
                />
              </div>
            )
          ) : (
            <div className="min-h-[70px] rounded-[0.4rem] border border-[#c29766]/45 bg-[#160e0b]/80 px-[0.85rem] py-[0.72rem] text-center">
              {drawingLot ? (
                <>
                  <p className="font-shrine-serif m-0 text-[1rem] tracking-[0.1em] text-[#f9e9d2]">
                    正在从签筒取签…
                  </p>
                  <p className="mt-1 mb-0 text-[0.78rem] text-[#cbb195]">
                    竹签落定后即刻认签
                  </p>
                </>
              ) : displayLotSession.step === 'ask-permission' ? (
                <>
                  <p className="font-shrine-serif m-0 text-[1rem] tracking-[0.1em] text-[#f9e9d2]">
                    可以求一支签吗？
                  </p>
                  <p className="mt-1 mb-0 text-[0.78rem] text-[#cbb195]">
                    得一个圣杯后即可取签
                  </p>
                </>
              ) : displayLotSession.step === 'pick-lot' ? (
                activePlayableLots.length === 0 ? (
                  <>
                    <p className="font-shrine-serif m-0 text-[1rem] tracking-[0.1em] text-[#f9e9d2]">
                      当前签库暂无有效签诗
                    </p>
                    <p className="mt-1 mb-0 text-[0.78rem] text-[#cbb195]">
                      「{activeLibrary.name}」为空 · 请先添置或切换
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-shrine-serif m-0 text-[1rem] tracking-[0.1em] text-[#f9e9d2]">
                      {displayLotSession.lastUnconfirmedLot ? '这支签未确认' : '圣杯已准 · 可抽一支'}
                    </p>
                    <p className="mt-1 mb-0 text-[0.78rem] text-[#cbb195]">
                      {displayLotSession.lastUnconfirmedLot
                        ? `第 ${displayLotSession.lastUnconfirmedLot} 签未得三圣杯 · 可再抽一支`
                        : `当前签库：${activeLibrary.name}`}
                    </p>
                  </>
                )
              ) : displayLotSession.step === 'confirm-lot' ? (
                <>
                  <p className="font-shrine-serif m-0 text-[1rem] tracking-[0.1em] text-[#f9e9d2]">
                    是第 {displayLotSession.currentLot} 签吗？
                  </p>
                  <p className="mt-1 mb-0 text-[0.8rem] tracking-[0.08em] text-[#e5c7a6]">
                    连得圣筊 {displayLotSession.confirmStreak} / 3
                  </p>
                </>
              ) : (
                <>
                  <p className="font-shrine-serif m-0 text-[1rem] tracking-[0.1em] text-[#f9e9d2]">
                    {displayLotSession.endReason === 'confirmed' && displayLotSession.confirmedLot
                      ? `已确认第 ${displayLotSession.confirmedLot} 签`
                      : displayLotSession.endReason === 'permission-denied'
                        ? '本次未准求签'
                        : '本次求签已结束'}
                  </p>
                  <p className="mt-1 mb-0 text-[0.78rem] text-[#cbb195]">
                    {confirmedLotEntry
                      ? '轻触桌上竹签可看签文'
                      : '可点按下方按钮开始新的求签'}
                  </p>
                </>
              )}
            </div>
          )}

          <div className="shrine-stage">
            {mode === 'lot' && cylinderStage !== 'hidden' && (
              <LotCylinder
                cylinderRef={cylinderRef}
                visible={cylinderStage === 'fading-in' || cylinderStage === 'shaking'}
                shaking={cylinderStage === 'shaking'}
              />
            )}
            <div className="shrine-cups" aria-hidden="true">
              <span
                ref={(el) => {
                  cupRefs.current[0] = el;
                }}
                className="cup-sprite"
                data-face={lastCast?.a ? 'flat' : 'round'}
              />
              <span
                ref={(el) => {
                  cupRefs.current[1] = el;
                }}
                className="cup-sprite"
                data-face={lastCast?.b ? 'flat' : 'round'}
              />
            </div>
            {mode === 'lot' && (
              <div ref={slipTargetRef} className="bamboo-slip-slot">
                {settledSlipLotNumber && (
                  <AgedBambooSlip
                    lotNumber={settledSlipLotNumber}
                    interactive={Boolean(confirmedLotEntry)}
                    onClick={() => setLotSheetOpen(true)}
                  />
                )}
              </div>
            )}
          </div>
        </div>

        <p
          className="font-shrine-serif mt-[0.15rem] mb-[0.8rem] min-h-[2rem] text-center text-[1.08rem] tracking-[0.1em] text-[#f1c998]"
          role="status"
        >
          {resultLabel}
        </p>

        <div
          className={`mx-[clamp(0.95rem,5vw,1.6rem)] grid gap-[0.6rem] ${
            showEndButton ? 'grid-cols-2' : 'grid-cols-1'
          }`}
        >
          <button
            type="button"
            disabled={primaryButtonDisabled}
            onClick={mode === 'ask' ? handleAskPrimaryAction : handleLotPrimaryAction}
            className="shrine-primary-btn min-h-[44px] rounded-[0.4rem] px-[0.72rem] py-[0.55rem] whitespace-nowrap"
          >
            {primaryButtonText}
          </button>
          {showEndButton && (
            <button
              type="button"
              disabled={busy || drawingLot}
              onClick={mode === 'ask' ? handleAskEnd : handleLotEnd}
              className="shrine-secondary-btn min-h-[44px] rounded-[0.4rem] px-[0.72rem] py-[0.55rem] whitespace-nowrap"
            >
              {endButtonText}
            </button>
          )}
        </div>

        <div className="mx-[clamp(0.95rem,5vw,1.6rem)] mt-[0.35rem] flex flex-col items-center">
          {settings.motionEnabled &&
          sensorStatus === 'needs-permission' &&
          !isCurrentModeEnded ? (
            <button
              type="button"
              onClick={requestMotionPermission}
              className="min-h-[44px] rounded-md px-3 py-1.5 text-[0.75rem] text-[#d5be9e] underline decoration-[#b7915f]/50 underline-offset-4 transition-colors hover:text-[#fff0d5]"
            >
              轻触授权晃动掷筊
            </button>
          ) : compactMotionHint ? (
            <p
              className="m-0 py-0.5 text-center text-[0.7rem] tracking-[0.04em] text-[#b49f86]/80"
              role="status"
            >
              {compactMotionHint}
            </p>
          ) : null}
        </div>

        {activeCasts.length > 0 && (
          <section className="mx-[clamp(0.95rem,5vw,1.6rem)] mt-4 rounded-[0.35rem] border border-[#906746]/42 bg-[#241a13] px-[0.8rem] pt-[0.65rem] pb-[0.35rem]">
            <h2 className="m-0 mb-[0.45rem] text-[0.91rem] font-medium tracking-[0.14em] text-[#e8bc94]">
              {mode === 'ask' ? '本次问事' : '本次求签'}
            </h2>
            <ol className="m-0 list-none p-0">
              {activeCasts.map((cast, index) => {
                const stepTag =
                  mode === 'ask'
                    ? cast.stage === 'ask-followup'
                      ? '补充再问 · '
                      : ''
                    : cast.stage === 'lot-permission'
                      ? '请示求签 · '
                      : cast.lotNumber
                        ? `认第 ${cast.lotNumber} 签 · `
                        : '认签 · ';
                const castQuestionText =
                  mode === 'ask'
                    ? (cast.question ??
                      (cast.stage === 'ask-followup'
                        ? displayAskSession.followUp
                        : displayAskSession.question))
                    : '';

                return (
                  <li
                    key={`${cast.time}-${index}`}
                    className="flex justify-between gap-4 border-b border-[#b7a37a]/13 py-[0.48rem] text-[#e8dbc5] last:border-b-0"
                  >
                    <div className="min-w-0">
                      <small className="block text-[0.84rem] text-[#b9b29f]">
                        第 {index + 1} 掷 · {stepTag}
                        {CAST_COPY[cast.kind][1]}
                      </small>
                      {mode === 'ask' && (
                        <div className="mt-0.5 truncate text-[0.78rem] text-[#cbb69a]">
                          {castQuestionText || '未写下问题'}
                        </div>
                      )}
                    </div>
                    <span className="shrink-0">{CAST_COPY[cast.kind][0]}</span>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {mode === 'ask' && askArchives.length > 0 && (
          <details className="mx-[clamp(0.95rem,5vw,1.6rem)] mt-4 rounded-[0.35rem] border border-[#906746]/42 bg-[#241a13] px-[0.8rem] pt-[0.65rem] pb-[0.35rem]">
            <summary className="cursor-pointer py-1 text-[0.91rem] font-medium tracking-[0.14em] text-[#e8bc94]">
              以往问事
            </summary>
            <ol className="m-0 mt-1 list-none p-0">
              {askArchives
                .slice()
                .reverse()
                .map((session, idx) => {
                  const firstQ = session.casts[0]?.question ?? session.question;
                  const followQ = session.casts[1]?.question ?? session.followUp;
                  const endedTimeText = session.endedAt
                    ? new Date(session.endedAt).toLocaleString('zh-CN', {
                        month: 'numeric',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '';
                  return (
                    <li
                      key={session.id ?? `${session.casts[0]?.time ?? idx}-${idx}`}
                      className="block border-b border-[#b7a37a]/13 py-[0.48rem] text-[#e8dbc5] last:border-b-0"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span>{firstQ || '未写下问题'}</span>
                        {endedTimeText && (
                          <span className="shrink-0 text-[0.72rem] text-[#a9947b]">
                            {endedTimeText}
                          </span>
                        )}
                      </div>
                      {(followQ || session.casts.length > 1) && (
                        <div className="text-[0.78rem] text-[#cbb69a]">
                          补充：{followQ || '未写下问题'}
                        </div>
                      )}
                      <small className="text-[0.84rem] text-[#b9b29f]">
                        {session.casts.map((x) => CAST_COPY[x.kind]?.[0] ?? '').join(' · ')}
                      </small>
                    </li>
                  );
                })}
            </ol>
          </details>
        )}

        {mode === 'lot' && lotArchives.length > 0 && (
          <details className="mx-[clamp(0.95rem,5vw,1.6rem)] mt-4 rounded-[0.35rem] border border-[#906746]/42 bg-[#241a13] px-[0.8rem] pt-[0.65rem] pb-[0.35rem]">
            <summary className="cursor-pointer py-1 text-[0.91rem] font-medium tracking-[0.14em] text-[#e8bc94]">
              以往求签
            </summary>
            <ol className="m-0 mt-1 list-none p-0">
              {lotArchives
                .slice()
                .reverse()
                .map((session, idx) => (
                  <li
                    key={`${session.casts[0]?.time ?? idx}-${idx}`}
                    className="block border-b border-[#b7a37a]/13 py-[0.48rem] text-[#e8dbc5] last:border-b-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span>
                          {session.confirmedLot
                            ? `已确认第 ${session.confirmedLot} 签`
                            : session.endReason === 'permission-denied'
                              ? '未准求签'
                              : '未确认签号（已结束）'}
                        </span>
                        {session.lockedLot?.ganzhi ? (
                          <span className="ml-1.5 text-[0.82rem] text-[#cbb69a]">
                            {session.lockedLot.ganzhi}
                          </span>
                        ) : null}
                      </div>
                      {session.lockedLot && session.endReason === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => setViewingArchiveLot(session.lockedLot ?? null)}
                          className="min-h-[44px] shrink-0 px-2 text-xs text-[#e8bc94] underline decoration-[#b7915f]/45 underline-offset-4 hover:text-[#fff0d5]"
                        >
                          查看原签诗
                        </button>
                      )}
                    </div>
                    {session.lockedLot && (
                      <div className="text-[0.76rem] text-[#bca68c]">
                        {session.lockedLot.libraryName}
                      </div>
                    )}
                    <small className="text-[0.84rem] text-[#b9b29f]">
                      {session.casts.map((x) => CAST_COPY[x.kind]?.[0] ?? '').join(' · ')}
                    </small>
                  </li>
                ))}
            </ol>
          </details>
        )}

        <p className="mx-4 mt-[1.1rem] mb-0 text-center text-[0.78rem] text-[#c3ab93]">
          虚拟掷筊 · 提问与结果仅保存在此浏览器
        </p>
      </main>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <SettingsModal
        open={settingsOpen && !libraryOpen}
        onClose={() => setSettingsOpen(false)}
        motionEnabled={settings.motionEnabled}
        onToggleMotion={toggleMotionSetting}
        sensorStatus={sensorStatus}
        onRequestPermission={requestMotionPermission}
        soundEnabled={settings.soundEnabled}
        onToggleSound={toggleSoundSetting}
        audioSupported={audioSupported}
        audioUnlocked={audioUnlocked}
        activeLibraryName={activeLibrary.name}
        activeLibraryCount={activePlayableLots.length}
        onOpenLotLibrary={() => setLibraryOpen(true)}
        archiveCount={askArchives.length + lotArchives.length}
        onClearArchives={() => {
          askArchivesRef.current = [];
          saveJson(ASK_ARCHIVE_KEY, []);
          setAskArchives([]);
          setLotArchives([]);
        }}
      />
      <LotLibraryModal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        activeLibraryId={activeLibraryId}
        onSelectActiveLibrary={(id) => setActiveLibraryId(id)}
        customLibrary={customLibrary}
        onSaveCustomLibrary={(nextLib) => setCustomLibrary(nextLib)}
      />
      <LotSheetModal
        entry={viewingArchiveLot ?? (lotSheetOpen ? confirmedLotEntry : null)}
        onClose={() => {
          setViewingArchiveLot(null);
          setLotSheetOpen(false);
        }}
      />
    </>
  );
}
