import {
  classifyCast,
  type AskSessionData,
  type CastRecord,
  type LotSessionData,
} from '../types/jiaobei';

export function createAskRoundId(now = Date.now()): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `ask_${now}_${rand}`;
}

export function createInitialAskSession(): AskSessionData {
  return {
    id: createAskRoundId(),
    question: '',
    followUp: '',
    followUpPhase: 'none',
    casts: [],
    ended: false,
  };
}

export function createInitialLotSession(): LotSessionData {
  return {
    step: 'ask-permission',
    currentLot: '',
    confirmStreak: 0,
    confirmedLot: '',
    lastUnconfirmedLot: '',
    casts: [],
  };
}

export function formatLotCore(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return trimmed.replace(/^第\s*/, '').replace(/\s*[签籤]$/, '').trim() || trimmed;
}

export function resolveAskFollowUpPhase(session: AskSessionData): NonNullable<AskSessionData['followUpPhase']> {
  if (session.ended) return 'done';
  if (session.casts.length === 0) return 'none';
  if (session.casts.length === 1 && session.casts[0].kind === 'xiao') {
    if (
      session.followUpPhase === 'choice' ||
      session.followUpPhase === 'editing' ||
      session.followUpPhase === 'ready'
    ) {
      return session.followUpPhase;
    }
    return 'choice';
  }
  return 'done';
}

export function canAskToss(session: AskSessionData): boolean {
  if (session.ended) return false;
  if (session.casts.length === 0) return true;
  return resolveAskFollowUpPhase(session) === 'ready';
}

export function isAskAwaitingFollowUp(session: AskSessionData): boolean {
  return !session.ended && session.casts.length === 1 && session.casts[0].kind === 'xiao';
}

export function beginAskFollowUpEdit(session: AskSessionData): AskSessionData {
  if (session.ended || session.casts.length !== 1 || session.casts[0].kind !== 'xiao') {
    return session;
  }
  if (resolveAskFollowUpPhase(session) !== 'choice') {
    return session;
  }
  return {
    ...session,
    followUpPhase: 'editing',
  };
}

export function confirmAskFollowUpEdit(session: AskSessionData): AskSessionData {
  if (session.ended || session.casts.length !== 1 || session.casts[0].kind !== 'xiao') {
    return session;
  }
  if (resolveAskFollowUpPhase(session) !== 'editing') {
    return session;
  }
  return {
    ...session,
    followUp: session.followUp.trim(),
    followUpPhase: 'ready',
  };
}

export function applyAskCast(
  session: AskSessionData,
  a: boolean,
  b: boolean,
  time = Date.now(),
): AskSessionData {
  if (!canAskToss(session)) return session;

  const kind = classifyCast(a, b);
  const isFirstCast = session.casts.length === 0;
  const stage: CastRecord['stage'] = isFirstCast ? 'ask-first' : 'ask-followup';
  const questionText = isFirstCast ? session.question.trim() : session.followUp.trim();
  const nextCast: CastRecord = {
    a,
    b,
    kind,
    time,
    stage,
    question: questionText,
  };
  const nextCasts = [...session.casts, nextCast];

  // First cast: sheng or yin ends immediately; only xiao enters follow-up choice.
  // Second cast: always concludes the ask session.
  const ended = !isFirstCast || kind !== 'xiao';

  return {
    ...session,
    id: session.id || createAskRoundId(time),
    question: isFirstCast ? questionText : session.question,
    followUp: isFirstCast ? session.followUp : questionText,
    followUpPhase: ended ? 'done' : 'choice',
    casts: nextCasts,
    ended,
    ...(ended ? { endedAt: time } : {}),
  };
}

export function endAskSession(session: AskSessionData, time = Date.now()): AskSessionData {
  if (session.ended) return session;
  return {
    ...session,
    id: session.id || createAskRoundId(time),
    ended: true,
    followUpPhase: 'done',
    endedAt: session.endedAt ?? time,
  };
}

export interface FinalizeAskResult {
  saved: boolean;
  record: AskSessionData;
  archives: AskSessionData[];
}

/*
 * 给 Codex：接入闲人机
 * 1. 从哪里接：
 *    - 完整记录的规范化与去重由本函数 finalizeAndSaveAskRecord(session, archives, now) 处理，
 *      页面层统一由 src/App.tsx 的 commitCompletedAskRecord(session) 在一轮问事结束时调用
 *      （首掷圣筊/阴筊、补问第二掷、或首掷笑筊后点「结束这次」时触发）。
 *    - 本轮唯一编号为 record.id（字符串，如 "ask_1764835200000_k8m2p1"），按 record.id 去重。
 *    - 首掷笑筊、补问后圣筊的假数据示例（字段与实际运行完全一致）：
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
 *    - 由闲人机在发起问事时绑定目标角色与会话 ID（不要等结束时才按当时打开的聊天归属）。
 *    - 结束后按 record.id 去重，在当初绑定的原会话中插入一张「掷筊」记录卡，
 *      来源标为「掷筊」，不要伪装成用户消息或角色台词，也不要把独立页面的旧记录批量导入聊天。
 * 3. 以后怎么进记忆：
 *    - 让现有记忆总结流程能读取这张「掷筊」记录卡，按普通聊天的同一套标准评估是否值得长期记忆；
 *    - 需要记时保留问题原文（空则留空，勿补猜）、结果（圣筊/笑筊/阴筊）、时间（endedAt）与来源（掷筊）；
 *    - 笑筊不算同意，针对当下的结果不自动变成永久设定；不为此额外调用 AI，也不触发 AI 或字卡回复。
 */
export function finalizeAndSaveAskRecord(
  session: AskSessionData,
  archives: AskSessionData[],
  now = Date.now(),
): FinalizeAskResult {
  if (!session.ended || session.casts.length === 0) {
    return { saved: false, record: session, archives };
  }

  const lastCastTime = session.casts[session.casts.length - 1]?.time ?? now;
  const recordId = session.id || createAskRoundId(lastCastTime);
  const firstQuestion = session.question.trim();
  const followUpQuestion = session.followUp.trim();

  const normalizedCasts: CastRecord[] = session.casts.map((cast, index) => ({
    ...cast,
    stage: cast.stage ?? (index === 0 ? 'ask-first' : 'ask-followup'),
    question:
      typeof cast.question === 'string'
        ? cast.question
        : index === 0
          ? firstQuestion
          : followUpQuestion,
  }));

  const record: AskSessionData = {
    id: recordId,
    question: firstQuestion,
    followUp: followUpQuestion,
    followUpPhase: 'done',
    casts: normalizedCasts,
    ended: true,
    endedAt: session.endedAt ?? lastCastTime,
  };

  if (archives.some((item) => Boolean(item.id) && item.id === recordId)) {
    return { saved: false, record, archives };
  }

  return {
    saved: true,
    record,
    archives: [...archives, record],
  };
}

export function canLotToss(session: LotSessionData): boolean {
  return session.step === 'ask-permission' || session.step === 'confirm-lot';
}

export function submitLotNumber(
  session: LotSessionData,
  rawLot: string,
  lockedLot?: LotSessionData['lockedLot'],
): LotSessionData {
  if (session.step !== 'pick-lot') return session;
  const lotCore = formatLotCore(rawLot);
  if (!lotCore) return session;

  return {
    ...session,
    step: 'confirm-lot',
    currentLot: lotCore,
    confirmStreak: 0,
    lastUnconfirmedLot: '',
    lockedLot,
  };
}

export function applyLotCast(
  session: LotSessionData,
  a: boolean,
  b: boolean,
  time = Date.now(),
): LotSessionData {
  if (!canLotToss(session)) return session;

  const kind = classifyCast(a, b);

  if (session.step === 'ask-permission') {
    const nextCast: CastRecord = {
      a,
      b,
      kind,
      time,
      stage: 'lot-permission',
    };
    const nextCasts = [...session.casts, nextCast];

    if (kind === 'sheng') {
      return {
        ...session,
        step: 'pick-lot',
        confirmStreak: 0,
        lastUnconfirmedLot: '',
        casts: nextCasts,
      };
    }

    return {
      ...session,
      step: 'ended',
      confirmStreak: 0,
      casts: nextCasts,
      endReason: 'permission-denied',
    };
  }

  // session.step === 'confirm-lot'
  const lotCore = session.currentLot;
  const nextCast: CastRecord = {
    a,
    b,
    kind,
    time,
    stage: 'lot-confirm',
    lotNumber: lotCore,
  };
  const nextCasts = [...session.casts, nextCast];

  if (kind === 'sheng') {
    const nextStreak = session.confirmStreak + 1;
    if (nextStreak >= 3) {
      return {
        ...session,
        step: 'ended',
        confirmStreak: 3,
        confirmedLot: lotCore,
        casts: nextCasts,
        endReason: 'confirmed',
      };
    }
    return {
      ...session,
      confirmStreak: nextStreak,
      casts: nextCasts,
    };
  }

  // xiao or yin during lot confirmation: reset streak to 0 and return to pick-lot
  return {
    ...session,
    step: 'pick-lot',
    currentLot: '',
    confirmStreak: 0,
    lastUnconfirmedLot: lotCore,
    casts: nextCasts,
    lockedLot: undefined,
  };
}

export function endLotSession(session: LotSessionData): LotSessionData {
  if (session.step === 'ended') return session;
  return {
    ...session,
    step: 'ended',
    endReason: 'manual',
  };
}
