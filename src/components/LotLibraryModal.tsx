import { useEffect, useState } from 'react';
import { ArrowLeft, Plus, Trash2, X } from 'lucide-react';
import {
  BUILTIN_JIAZI_LIBRARY,
  BUILTIN_JIAZI_SOURCE_LABEL,
} from '../config/jiaziLots';
import {
  cloneBuiltinToCustomLibrary,
  createEmptyCustomLibrary,
  getPlayableLots,
  parseBatchLotInput,
  type BatchParseResult,
} from '../config/lotPool';
import type { LotEntry, LotLibraryData, LotLibraryId } from '../types/jiaobei';
import { formatLotCore } from '../utils/divinationEngine';

interface LotLibraryModalProps {
  open: boolean;
  onClose: () => void;
  activeLibraryId: LotLibraryId;
  onSelectActiveLibrary: (id: LotLibraryId) => void;
  customLibrary: LotLibraryData | null;
  onSaveCustomLibrary: (lib: LotLibraryData) => void;
}

type CustomEditorTab = 'entries' | 'batch';

export function LotLibraryModal({
  open,
  onClose,
  activeLibraryId,
  onSelectActiveLibrary,
  customLibrary,
  onSaveCustomLibrary,
}: LotLibraryModalProps) {
  const [viewTab, setViewTab] = useState<LotLibraryId>(activeLibraryId);
  const [editorTab, setEditorTab] = useState<CustomEditorTab>('entries');
  const [showBuiltinList, setShowBuiltinList] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'copy' | 'blank' | null>(null);

  // Single-entry editor state
  const [editingIndex, setEditingIndex] = useState<number | 'new' | null>(null);
  const [draftNumber, setDraftNumber] = useState('');
  const [draftGanzhi, setDraftGanzhi] = useState('');
  const [draftText, setDraftText] = useState('');
  const [draftSource, setDraftSource] = useState('');
  const [draftError, setDraftError] = useState('');

  // Batch paste state
  const [batchRaw, setBatchRaw] = useState('');
  const [batchPreview, setBatchPreview] = useState<BatchParseResult | null>(null);
  const [batchMessage, setBatchMessage] = useState('');

  useEffect(() => {
    if (!open) {
      setConfirmAction(null);
      setEditingIndex(null);
      setDraftError('');
      setBatchMessage('');
      return;
    }
    setViewTab(activeLibraryId);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, activeLibraryId, onClose]);

  if (!open) return null;

  const customPlayableCount = customLibrary ? getPlayableLots(customLibrary).length : 0;

  const performCopyBuiltin = () => {
    const cloned = cloneBuiltinToCustomLibrary();
    onSaveCustomLibrary(cloned);
    onSelectActiveLibrary('custom');
    setViewTab('custom');
    setEditorTab('entries');
    setConfirmAction(null);
    setEditingIndex(null);
  };

  const performCreateBlank = () => {
    const blank = createEmptyCustomLibrary('我的签库');
    onSaveCustomLibrary(blank);
    onSelectActiveLibrary('custom');
    setViewTab('custom');
    setEditorTab('entries');
    setConfirmAction(null);
    setEditingIndex('new');
    setDraftNumber('');
    setDraftGanzhi('');
    setDraftText('');
    setDraftSource('');
    setDraftError('');
  };

  const handleCopyRequest = () => {
    if (customLibrary && customLibrary.items.length > 0 && confirmAction !== 'copy') {
      setConfirmAction('copy');
      return;
    }
    performCopyBuiltin();
  };

  const handleBlankRequest = () => {
    if (customLibrary && customLibrary.items.length > 0 && confirmAction !== 'blank') {
      setConfirmAction('blank');
      return;
    }
    performCreateBlank();
  };

  const openNewEntry = () => {
    setEditingIndex('new');
    setDraftNumber('');
    setDraftGanzhi('');
    setDraftText('');
    setDraftSource('');
    setDraftError('');
  };

  const openEditEntry = (idx: number, item: LotEntry) => {
    setEditingIndex(idx);
    setDraftNumber(item.number);
    setDraftGanzhi(item.ganzhi ?? '');
    setDraftText(item.text);
    setDraftSource(item.source ?? '');
    setDraftError('');
  };

  const handleSaveEntry = () => {
    if (!customLibrary) return;
    const cleanNum = formatLotCore(draftNumber);
    const cleanText = draftText.replace(/\r\n?/g, '\n').trim();
    const cleanGanzhi = draftGanzhi.trim();
    const cleanSource = draftSource.trim();

    if (!cleanNum) {
      setDraftError('请填写签号（例如 1 或 甲子）。');
      return;
    }
    if (!cleanText) {
      setDraftError('请填写签诗正文。');
      return;
    }
    const duplicateIdx = customLibrary.items.findIndex(
      (item, idx) => idx !== editingIndex && item.number.trim() === cleanNum,
    );
    if (duplicateIdx !== -1) {
      setDraftError(`第 ${cleanNum} 签已存在，请更换签号或编辑原条目。`);
      return;
    }

    const nextEntry: LotEntry = {
      number: cleanNum,
      ...(cleanGanzhi ? { ganzhi: cleanGanzhi } : {}),
      text: cleanText,
      ...(cleanSource ? { source: cleanSource } : {}),
    };

    const nextItems = [...customLibrary.items];
    if (editingIndex === 'new') {
      nextItems.push(nextEntry);
    } else if (typeof editingIndex === 'number') {
      nextItems[editingIndex] = nextEntry;
    }

    onSaveCustomLibrary({ ...customLibrary, items: nextItems });
    setEditingIndex(null);
    setDraftError('');
  };

  const handleDeleteEntry = (idx: number) => {
    if (!customLibrary) return;
    const nextItems = customLibrary.items.filter((_, itemIdx) => itemIdx !== idx);
    onSaveCustomLibrary({ ...customLibrary, items: nextItems });
    if (editingIndex === idx) {
      setEditingIndex(null);
    }
  };

  const handleBatchPreview = () => {
    setBatchMessage('');
    const result = parseBatchLotInput(batchRaw);
    setBatchPreview(result);
  };

  const handleApplyBatch = () => {
    if (!customLibrary || !batchPreview || batchPreview.hasErrors) return;
    if (batchPreview.validEntries.length === 0) return;

    onSaveCustomLibrary({
      ...customLibrary,
      items: batchPreview.validEntries,
    });
    setBatchRaw('');
    setBatchPreview(null);
    setBatchMessage(`已更新我的签库（共 ${batchPreview.validEntries.length} 首）`);
    setEditorTab('entries');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0a0705]/78 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        id="lot-library-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="lot-library-title"
        className="flex max-h-[90svh] w-full max-w-[30rem] flex-col rounded-t-2xl border border-[#906746]/60 bg-[#1a1410] text-[#f1dfc7] shadow-2xl sm:rounded-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[#b7a37a]/25 px-5 pt-4 pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="返回设置"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-[#d8b98b] hover:bg-[#241a15] hover:text-[#fff0d5]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <div>
              <h2
                id="lot-library-title"
                className="font-shrine-serif text-base font-medium tracking-[0.14em] text-[#f3ddbe]"
              >
                签库
              </h2>
              <p className="m-0 text-xs text-[#c3ab93]">
                当前求签使用：
                {activeLibraryId === 'builtin-jiazi'
                  ? '内置《六十甲子签》（60 首）'
                  : `${customLibrary?.name || '我的签库'}（${customPlayableCount} 首）`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭签库"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-[#d8b98b] hover:bg-[#241a15] hover:text-[#fff0d5]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Library Switcher */}
        <div
          role="tablist"
          aria-label="选择签库版本"
          className="grid shrink-0 grid-cols-2 border-b border-[#b7a37a]/20 px-5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewTab === 'builtin-jiazi'}
            onClick={() => {
              setViewTab('builtin-jiazi');
              onSelectActiveLibrary('builtin-jiazi');
            }}
            className={`min-h-[44px] border-b-2 text-[0.84rem] tracking-[0.06em] whitespace-nowrap transition-colors ${
              viewTab === 'builtin-jiazi'
                ? 'border-[#d99a71] font-medium text-[#fff0d5]'
                : 'border-transparent text-[#bca68c] hover:text-[#e6c9a1]'
            }`}
          >
            内置《六十甲子签》
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewTab === 'custom'}
            onClick={() => {
              setViewTab('custom');
              if (customLibrary) {
                onSelectActiveLibrary('custom');
              }
            }}
            className={`min-h-[44px] border-b-2 text-[0.84rem] tracking-[0.06em] whitespace-nowrap transition-colors ${
              viewTab === 'custom'
                ? 'border-[#d99a71] font-medium text-[#fff0d5]'
                : 'border-transparent text-[#bca68c] hover:text-[#e6c9a1]'
            }`}
          >
            我的签库{customLibrary ? `（${customPlayableCount}）` : ''}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pt-4 pb-[calc(1.35rem+env(safe-area-inset-bottom))]">
          {viewTab === 'builtin-jiazi' ? (
            <div className="space-y-3.5">
              <div className="rounded-md border border-[#906746]/45 bg-[#241a13] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[#f3ddbe]">
                    内置《六十甲子签》
                  </span>
                  <span className="text-xs text-[#cbb195]">只读 · 共 60 首</span>
                </div>
                <p className="mt-1.5 mb-0 text-xs leading-relaxed text-[#c9b399]">
                  底本来源：{BUILTIN_JIAZI_SOURCE_LABEL}（第 1 签甲子至第 60 签癸亥原文，不含现代解说）。已设为当前求签签库。
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyRequest}
                    className="shrine-primary-btn min-h-[44px] rounded-md px-2.5 py-2 text-xs font-medium whitespace-nowrap"
                  >
                    复制成我的签库
                  </button>
                  <button
                    type="button"
                    onClick={handleBlankRequest}
                    className="shrine-secondary-btn min-h-[44px] rounded-md px-2.5 py-2 text-xs whitespace-nowrap"
                  >
                    从空白新建一套
                  </button>
                </div>

                {confirmAction && (
                  <div className="mt-3 rounded-md border border-[#b96b52]/55 bg-[#1a110d] p-3">
                    <p className="m-0 text-xs leading-relaxed text-[#f1c998]">
                      「我的签库」里已有 {customLibrary?.items.length ?? 0} 条记录，继续将覆盖现有「我的签库」。
                    </p>
                    <div className="mt-2.5 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="shrine-secondary-btn min-h-[44px] rounded-md px-3 text-xs whitespace-nowrap"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={
                          confirmAction === 'copy'
                            ? performCopyBuiltin
                            : performCreateBlank
                        }
                        className="shrine-primary-btn min-h-[44px] rounded-md px-3 text-xs whitespace-nowrap"
                      >
                        确认覆盖
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowBuiltinList((prev) => !prev)}
                  className="min-h-[44px] w-full rounded-md border border-[#906746]/35 bg-[#201611] px-3 text-left text-xs text-[#dcc3a1] hover:bg-[#281c15]"
                >
                  {showBuiltinList ? '收起内置签诗目录' : '查看全部 60 首内置签诗（只读）'}
                </button>
                {showBuiltinList && (
                  <ol className="mt-2.5 m-0 list-none space-y-2 p-0">
                    {BUILTIN_JIAZI_LIBRARY.items.map((item) => (
                      <li
                        key={item.number}
                        className="border-b border-[#b7a37a]/15 pb-2 text-xs last:border-b-0"
                      >
                        <div className="font-medium text-[#e8bc94]">
                          第 {item.number} 签 {item.ganzhi ?? ''}
                        </div>
                        <div className="mt-0.5 whitespace-pre-line leading-relaxed text-[#d7c6b0]">
                          {item.text}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          ) : !customLibrary ? (
            <div className="rounded-md border border-[#906746]/45 bg-[#241a13] p-4 text-center">
              <p className="m-0 text-sm text-[#f3ddbe]">尚未建立「我的签库」</p>
              <p className="mt-1.5 mb-3 text-xs leading-relaxed text-[#c9b399]">
                可复制内置《六十甲子签》再微调几首，或从空白开始填写自己的签诗。
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={performCopyBuiltin}
                  className="shrine-primary-btn min-h-[44px] rounded-md px-3 py-2 text-xs font-medium whitespace-nowrap"
                >
                  复制成我的签库
                </button>
                <button
                  type="button"
                  onClick={performCreateBlank}
                  className="shrine-secondary-btn min-h-[44px] rounded-md px-3 py-2 text-xs whitespace-nowrap"
                >
                  从空白新建一套
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {activeLibraryId !== 'custom' && (
                <div className="flex items-center justify-between gap-2 rounded-md border border-[#d99a71]/45 bg-[#2a1b14] px-3 py-2">
                  <span className="text-xs text-[#f1c998]">
                    当前求签仍在使用内置库
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectActiveLibrary('custom')}
                    className="shrine-primary-btn min-h-[44px] rounded-md px-3 text-xs whitespace-nowrap"
                  >
                    启用我的签库
                  </button>
                </div>
              )}

              <div className="rounded-md border border-[#906746]/45 bg-[#241a13] p-3.5 space-y-2.5">
                <div>
                  <label
                    htmlFor="custom-lib-name"
                    className="mb-1 block text-xs text-[#d8b98b]"
                  >
                    签库名称
                  </label>
                  <input
                    id="custom-lib-name"
                    value={customLibrary.name}
                    maxLength={40}
                    onChange={(event) =>
                      onSaveCustomLibrary({
                        ...customLibrary,
                        name: event.target.value,
                      })
                    }
                    placeholder="我的签库"
                    className="min-h-[44px] w-full rounded-md border border-[#c29766]/45 bg-[#150e0a] px-3 py-2 text-sm text-[#f9e9d2] placeholder:text-[#9c846b]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="custom-lib-source"
                    className="mb-1 block text-xs text-[#d8b98b]"
                  >
                    出处（可选）
                  </label>
                  <input
                    id="custom-lib-source"
                    value={customLibrary.source ?? ''}
                    maxLength={60}
                    onChange={(event) =>
                      onSaveCustomLibrary({
                        ...customLibrary,
                        source: event.target.value,
                      })
                    }
                    placeholder="可留空"
                    className="min-h-[44px] w-full rounded-md border border-[#c29766]/45 bg-[#150e0a] px-3 py-2 text-sm text-[#f9e9d2] placeholder:text-[#9c846b]"
                  />
                </div>
              </div>

              {/* Editor sub-tabs */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEditorTab('entries')}
                  className={`min-h-[44px] rounded-md border text-xs tracking-[0.08em] whitespace-nowrap transition-colors ${
                    editorTab === 'entries'
                      ? 'border-[#d99a71] bg-[#362219] font-medium text-[#fff0d5]'
                      : 'border-[#906746]/40 bg-[#1e1510] text-[#c3ab93]'
                  }`}
                >
                  逐条编辑（{customPlayableCount} 首）
                </button>
                <button
                  type="button"
                  onClick={() => setEditorTab('batch')}
                  className={`min-h-[44px] rounded-md border text-xs tracking-[0.08em] whitespace-nowrap transition-colors ${
                    editorTab === 'batch'
                      ? 'border-[#d99a71] bg-[#362219] font-medium text-[#fff0d5]'
                      : 'border-[#906746]/40 bg-[#1e1510] text-[#c3ab93]'
                  }`}
                >
                  批量粘贴
                </button>
              </div>

              {batchMessage && (
                <p className="m-0 text-xs text-[#e8bc94]" role="status">
                  {batchMessage}
                </p>
              )}

              {editorTab === 'entries' ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={openNewEntry}
                    className="shrine-secondary-btn inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md px-3 text-xs whitespace-nowrap hover:bg-[#2c2019]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    新增一签
                  </button>

                  {editingIndex !== null && (
                    <div className="rounded-md border border-[#d99a71]/55 bg-[#261b14] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#f3ddbe]">
                          {editingIndex === 'new' ? '新增签诗' : '编辑签诗'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingIndex(null);
                            setDraftError('');
                          }}
                          className="min-h-[44px] px-2 text-xs text-[#cbb195] hover:text-[#fff0d5]"
                        >
                          取消
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label
                            htmlFor="entry-number"
                            className="mb-1 block text-xs text-[#d8b98b]"
                          >
                            签号
                          </label>
                          <input
                            id="entry-number"
                            value={draftNumber}
                            onChange={(e) => setDraftNumber(e.target.value)}
                            placeholder="例如：1"
                            className="min-h-[44px] w-full rounded-md border border-[#c29766]/45 bg-[#150e0a] px-2.5 py-2 text-sm text-[#f9e9d2]"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="entry-ganzhi"
                            className="mb-1 block text-xs text-[#d8b98b]"
                          >
                            干支（可选）
                          </label>
                          <input
                            id="entry-ganzhi"
                            value={draftGanzhi}
                            onChange={(e) => setDraftGanzhi(e.target.value)}
                            placeholder="可留空"
                            className="min-h-[44px] w-full rounded-md border border-[#c29766]/45 bg-[#150e0a] px-2.5 py-2 text-sm text-[#f9e9d2]"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="entry-text"
                          className="mb-1 block text-xs text-[#d8b98b]"
                        >
                          签诗正文
                        </label>
                        <textarea
                          id="entry-text"
                          rows={4}
                          value={draftText}
                          onChange={(e) => setDraftText(e.target.value)}
                          placeholder="每行一句"
                          className="w-full rounded-md border border-[#c29766]/45 bg-[#150e0a] px-3 py-2 text-sm leading-relaxed text-[#f9e9d2]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="entry-source"
                          className="mb-1 block text-xs text-[#d8b98b]"
                        >
                          单条出处（可选）
                        </label>
                        <input
                          id="entry-source"
                          value={draftSource}
                          onChange={(e) => setDraftSource(e.target.value)}
                          placeholder="留空则沿用整套出处"
                          className="min-h-[44px] w-full rounded-md border border-[#c29766]/45 bg-[#150e0a] px-2.5 py-2 text-sm text-[#f9e9d2]"
                        />
                      </div>

                      {draftError && (
                        <p className="m-0 text-xs text-[#f09b84]" role="alert">
                          {draftError}
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={handleSaveEntry}
                        className="shrine-primary-btn min-h-[44px] w-full rounded-md px-3 text-xs font-medium whitespace-nowrap"
                      >
                        保存此签
                      </button>
                    </div>
                  )}

                  {customLibrary.items.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#b8a089]">
                      当前签库暂无签诗；可点上方「新增一签」或切换到「批量粘贴」。
                    </p>
                  ) : (
                    <ol className="m-0 list-none divide-y divide-[#b7a37a]/15 rounded-md border border-[#906746]/35 bg-[#201611] p-0">
                      {customLibrary.items.map((item, idx) => (
                        <li
                          key={`${item.number}-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-[#f3ddbe]">
                              第 {item.number} 签{item.ganzhi ? ` · ${item.ganzhi}` : ''}
                            </div>
                            <div className="mt-0.5 truncate text-xs text-[#cbb195]">
                              {item.text.split('\n')[0]}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditEntry(idx, item)}
                              className="min-h-[44px] rounded px-2.5 text-xs text-[#e8bc94] hover:bg-[#2c2019]"
                            >
                              编辑
                            </button>
                            <button
                              type="button"
                              aria-label={`删除第 ${item.number} 签`}
                              onClick={() => handleDeleteEntry(idx)}
                              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded text-[#c39282] hover:bg-[#2c2019] hover:text-[#f3aa95]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <button
                      type="button"
                      onClick={handleCopyRequest}
                      className="min-h-[44px] rounded-md border border-[#906746]/35 px-2 text-xs text-[#cbb195] hover:bg-[#241a13]"
                    >
                      重置为内置副本
                    </button>
                    <button
                      type="button"
                      onClick={handleBlankRequest}
                      className="min-h-[44px] rounded-md border border-[#906746]/35 px-2 text-xs text-[#cbb195] hover:bg-[#241a13]"
                    >
                      清空签库重来
                    </button>
                  </div>

                  {confirmAction && (
                    <div className="rounded-md border border-[#b96b52]/55 bg-[#1a110d] p-3">
                      <p className="m-0 text-xs leading-relaxed text-[#f1c998]">
                        当前「我的签库」已有 {customLibrary.items.length} 条记录，继续将覆盖原内容。
                      </p>
                      <div className="mt-2 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmAction(null)}
                          className="shrine-secondary-btn min-h-[44px] rounded-md px-3 text-xs whitespace-nowrap"
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          onClick={
                            confirmAction === 'copy'
                              ? performCopyBuiltin
                              : performCreateBlank
                          }
                          className="shrine-primary-btn min-h-[44px] rounded-md px-3 text-xs whitespace-nowrap"
                        >
                          确认覆盖
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="m-0 text-xs leading-relaxed text-[#cbb195]">
                    每首第一行写「第 X 签」（可带干支，如「第 1 签 甲子」），后面贴诗文，空一行分隔下一首。
                  </p>
                  <textarea
                    rows={7}
                    value={batchRaw}
                    onChange={(e) => {
                      setBatchRaw(e.target.value);
                      setBatchPreview(null);
                    }}
                    placeholder={'第 1 签\n第一句\n第二句\n\n第 2 签\n第一句\n第二句'}
                    className="w-full rounded-md border border-[#c29766]/45 bg-[#150e0a] px-3 py-2.5 text-sm leading-relaxed text-[#f9e9d2] placeholder:text-[#8b745d]"
                  />
                  <button
                    type="button"
                    disabled={!batchRaw.trim()}
                    onClick={handleBatchPreview}
                    className="shrine-secondary-btn min-h-[44px] w-full rounded-md px-3 text-xs font-medium whitespace-nowrap"
                  >
                    预览识别结果
                  </button>

                  {batchPreview && (
                    <div className="rounded-md border border-[#906746]/45 bg-[#201611] p-3 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#f3ddbe]">
                          识别到 {batchPreview.items.length} 条
                        </span>
                        <span
                          className={
                            batchPreview.hasErrors
                              ? 'text-[#f09b84]'
                              : 'text-[#d8b98b]'
                          }
                        >
                          {batchPreview.hasErrors ? '存在问题，未覆盖原库' : '可导入'}
                        </span>
                      </div>

                      {batchPreview.items.length > 0 && (
                        <ol className="m-0 max-h-48 list-none space-y-1.5 overflow-y-auto p-0 text-xs">
                          {batchPreview.items.map((item) => (
                            <li
                              key={item.index}
                              className="border-b border-[#b7a37a]/12 pb-1.5 last:border-b-0"
                            >
                              {item.error ? (
                                <span className="text-[#f09b84]">{item.error}</span>
                              ) : (
                                <span className="text-[#dfd0ba]">
                                  第 {item.index} 条 · 第 {item.number} 签
                                  {item.ganzhi ? `（${item.ganzhi}）` : ''} ·{' '}
                                  {item.text.split('\n')[0]}
                                </span>
                              )}
                            </li>
                          ))}
                        </ol>
                      )}

                      {!batchPreview.hasErrors &&
                        batchPreview.validEntries.length > 0 && (
                          <button
                            type="button"
                            onClick={handleApplyBatch}
                            className="shrine-primary-btn min-h-[44px] w-full rounded-md px-3 text-xs font-medium whitespace-nowrap"
                          >
                            确认覆盖我的签库（共 {batchPreview.validEntries.length} 首）
                          </button>
                        )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
