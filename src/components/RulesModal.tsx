import { useEffect } from 'react';
import { X } from 'lucide-react';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function RulesModal({ open, onClose }: RulesModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0a0705]/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        id="rules-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rules-title"
        className="max-h-[90svh] w-full max-w-[29rem] overflow-y-auto rounded-t-2xl border border-[#906746]/60 bg-[#1a1410] px-5 pt-5 pb-[calc(1.35rem+env(safe-area-inset-bottom))] text-[#f1dfc7] shadow-2xl sm:rounded-xl sm:pb-5"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#b7a37a]/25 pb-3">
          <div>
            <h2
              id="rules-title"
              className="font-shrine-serif text-base font-medium tracking-[0.14em] text-[#f3ddbe]"
            >
              规则说明
            </h2>
            <p className="mt-0.5 text-xs text-[#c3ab93]">
              仅说明本页「灯下请示」的交互流程，不代表各地庙宇通用规制
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭规则说明"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-transparent text-[#d8b98b] transition-colors hover:border-[#906746]/50 hover:bg-[#241a15] hover:text-[#fff0d5]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3.5 text-xs leading-relaxed text-[#dbccae]">
          <p className="m-0 rounded-md border border-[#906746]/35 bg-[#241a13]/75 px-3.5 py-2.5 text-[#f3ddbe]">
            想问一件事可不可以，就选「问事」；想看一首签诗，就选「求签」。
          </p>

          <section className="rounded-md border border-[#906746]/45 bg-[#241a13] p-3.5">
            <h3 className="m-0 text-sm font-medium tracking-[0.06em] text-[#f3ddbe]">
              一、筊杯判定
            </h3>
            <ul className="mt-2 mb-0 list-disc space-y-1 pl-4">
              <li>一平一凸为「圣筊」，两平为「笑筊」，两凸为「阴筊」，左右对调结果相同。</li>
              <li>每掷一次，只出一个结果。</li>
            </ul>
          </section>

          <section className="rounded-md border border-[#906746]/45 bg-[#241a13] p-3.5">
            <h3 className="m-0 text-sm font-medium tracking-[0.06em] text-[#f3ddbe]">
              二、问事（默认）
            </h3>
            <ul className="mt-2 mb-0 list-disc space-y-1 pl-4">
              <li>一轮问一件事，可写下或留空默念。</li>
              <li>首掷圣筊（「可以。」）或阴筊（「不可以。」）即结束本轮，不可在原问题下重掷。</li>
              <li>
                首掷笑筊（「这次没有明确答复。」）可点「补充后再问」先编辑补充内容（可留空），确认后再补掷一次，或点「结束这次」。
              </li>
              <li>
                补问仍属于同一轮，两掷各自的问题与结果会分开保留，不会覆盖第一次的记录；第二掷无论结果如何都结束，「换个问题」才另开新轮。
              </li>
            </ul>
          </section>

          <section className="rounded-md border border-[#906746]/45 bg-[#241a13] p-3.5">
            <h3 className="m-0 text-sm font-medium tracking-[0.06em] text-[#f3ddbe]">
              三、求签
            </h3>
            <ul className="mt-2 mb-0 list-disc space-y-1 pl-4">
              <li>先掷一次问能否求签；得圣筊才开放「抽一支」，阴筊或笑筊本次结束。</li>
              <li>点「抽一支」从当前签库有正文的签里抽取并锁定该签，确认前不展开签诗。</li>
              <li>
                需另掷连续三个圣筊方确认并展开签文（前一次准许求签不计入）；中途出现阴筊或笑筊计数清零，回到「抽一支」重新手动抽签。也可随时点「结束求签」。
              </li>
            </ul>
          </section>

          <section className="rounded-md border border-[#906746]/45 bg-[#241a13] p-3.5">
            <h3 className="m-0 text-sm font-medium tracking-[0.06em] text-[#f3ddbe]">
              四、状态与操作
            </h3>
            <ul className="mt-2 mb-0 list-disc space-y-1 pl-4">
              <li>
                问事与求签的进度和记录分开保存；刷新页面或切换模式不会重置已用的补问次数、已抽签号和认签进度，也不会重抽或重播。
              </li>
              <li>摇一摇与按钮共用相同限制：动画中、编辑问题时、等待抽签或本轮已结束时均不会触发掷筊，摇一摇也不会触发抽签。</li>
              <li>所有提问、签号与记录仅保存在当前浏览器本地。</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
