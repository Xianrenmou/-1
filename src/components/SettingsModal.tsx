import { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { MotionSensorStatus } from '../types/jiaobei';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  motionEnabled: boolean;
  onToggleMotion: () => void;
  sensorStatus: MotionSensorStatus;
  onRequestPermission: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  audioSupported: boolean;
  audioUnlocked: boolean;
  activeLibraryName: string;
  activeLibraryCount: number;
  onOpenLotLibrary: () => void;
  archiveCount: number;
  onClearArchives: () => void;
}

export function SettingsModal({
  open,
  onClose,
  motionEnabled,
  onToggleMotion,
  sensorStatus,
  onRequestPermission,
  soundEnabled,
  onToggleSound,
  audioSupported,
  audioUnlocked,
  activeLibraryName,
  activeLibraryCount,
  onOpenLotLibrary,
  archiveCount,
  onClearArchives,
}: SettingsModalProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmClear(false);
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const statusText = (() => {
    if (!motionEnabled || sensorStatus === 'disabled') {
      return '当前已关闭；若需晃动投掷，可随时重新开启。';
    }
    switch (sensorStatus) {
      case 'active':
        return '已开启并就绪，回到主界面轻晃手机即可掷筊。';
      case 'needs-permission':
        return '当前设备需轻触授权传感器权限后方可感应晃动。';
      case 'denied':
        return '未获得传感器权限，仍可使用下方按钮点按投掷。';
      case 'unsupported':
        return '当前浏览器或设备不支持体感传感器，仍可点按投掷。';
    }
  })();

  const soundStatusText = (() => {
    if (!audioSupported) {
      return '当前浏览器不支持 Web Audio 音效，掷筊将保持静音。';
    }
    if (!soundEnabled) {
      return '当前已关闭；晃动或点按掷筊时均保持静音。';
    }
    if (!audioUnlocked) {
      return '已开启；首次点击页面后启用声音，此前晃动投掷将静音。';
    }
    return '已开启并就绪，两片筊杯落桌时将分别发出木桌撞击声。';
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0a0705]/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        id="settings-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="max-h-[90svh] w-full max-w-[29rem] overflow-y-auto rounded-t-2xl border border-[#906746]/60 bg-[#1a1410] px-5 pt-5 pb-[calc(1.35rem+env(safe-area-inset-bottom))] text-[#f1dfc7] shadow-2xl sm:rounded-xl sm:pb-5"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#b7a37a]/25 pb-3">
          <div>
            <h2
              id="settings-title"
              className="font-shrine-serif text-base font-medium tracking-[0.14em] text-[#f3ddbe]"
            >
              设置
            </h2>
            <p className="mt-0.5 text-xs text-[#c3ab93]">
              调整灯下掷筊的交互与本地记录
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭设置菜单"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-transparent text-[#d8b98b] transition-colors hover:border-[#906746]/50 hover:bg-[#241a15] hover:text-[#fff0d5]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3.5">
          <div className="rounded-md border border-[#906746]/45 bg-[#241a13] p-3.5">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    id="motion-toggle-label"
                    className="text-sm font-medium tracking-[0.04em] text-[#f3ddbe]"
                  >
                    体感掷筊
                  </span>
                  <span className="text-xs text-[#d8b98b]">
                    {motionEnabled ? '已开启' : '已关闭'}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#c9b399]">
                  进入页面默认开启，轻晃手机即可代替点按完成掷筊；关闭后仅保留点按投掷。
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={motionEnabled}
                aria-labelledby="motion-toggle-label"
                onClick={onToggleMotion}
                className="flex min-h-[44px] min-w-[58px] shrink-0 items-center justify-center rounded-md p-1 focus-visible:outline-2 focus-visible:outline-[#f3c687]"
              >
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-7 w-12 items-center rounded-full border transition-colors ${
                    motionEnabled
                      ? 'border-[#d99a71] bg-[#964837]'
                      : 'border-[#7c614b]/70 bg-[#140e0b]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                      motionEnabled
                        ? 'translate-x-6 bg-[#fff1db]'
                        : 'translate-x-1 bg-[#b8a089]'
                    }`}
                  />
                </span>
              </button>
            </div>

            <p className="mt-2.5 border-t border-[#b7a37a]/20 pt-2.5 text-xs leading-relaxed text-[#dbccae]">
              {statusText}
            </p>

            {motionEnabled && sensorStatus === 'needs-permission' && (
              <div className="mt-2.5">
                <button
                  type="button"
                  onClick={onRequestPermission}
                  className="shrine-primary-btn min-h-[44px] w-full rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap"
                >
                  立即授权体感权限
                </button>
              </div>
            )}
          </div>

          <div className="rounded-md border border-[#906746]/45 bg-[#241a13] p-3.5">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    id="sound-toggle-label"
                    className="text-sm font-medium tracking-[0.04em] text-[#f3ddbe]"
                  >
                    掷筊音效
                  </span>
                  <span className="text-xs text-[#d8b98b]">
                    {soundEnabled ? '已开启' : '已关闭'}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#c9b399]">
                  筊杯首次落桌时播放短促木质撞击声；首次需由点击启用声音。
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={soundEnabled}
                aria-labelledby="sound-toggle-label"
                disabled={!audioSupported}
                onClick={onToggleSound}
                className="flex min-h-[44px] min-w-[58px] shrink-0 items-center justify-center rounded-md p-1 focus-visible:outline-2 focus-visible:outline-[#f3c687]"
              >
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-7 w-12 items-center rounded-full border transition-colors ${
                    soundEnabled && audioSupported
                      ? 'border-[#d99a71] bg-[#964837]'
                      : 'border-[#7c614b]/70 bg-[#140e0b]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                      soundEnabled && audioSupported
                        ? 'translate-x-6 bg-[#fff1db]'
                        : 'translate-x-1 bg-[#b8a089]'
                    }`}
                  />
                </span>
              </button>
            </div>

            <p className="mt-2.5 border-t border-[#b7a37a]/20 pt-2.5 text-xs leading-relaxed text-[#dbccae]">
              {soundStatusText}
            </p>
          </div>

          <div className="rounded-md border border-[#906746]/45 bg-[#241a13] p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-[#f3ddbe]">签库</div>
                <p className="mt-0.5 truncate text-xs text-[#c9b399]">
                  当前使用：{activeLibraryName}（{activeLibraryCount} 首）
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenLotLibrary}
                className="shrine-secondary-btn min-h-[44px] shrink-0 rounded-md px-3 text-xs whitespace-nowrap hover:bg-[#2f221b]"
              >
                切换或编辑
              </button>
            </div>
          </div>

          {archiveCount > 0 && (
            <div className="rounded-md border border-[#906746]/45 bg-[#241a13] p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-[#f3ddbe]">以往请示记录</div>
                  <p className="mt-0.5 text-xs text-[#c9b399]">
                    当前浏览器内共保存 {archiveCount} 次历史请示
                  </p>
                </div>

                {!confirmClear ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="shrine-secondary-btn inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-md px-3 text-xs whitespace-nowrap hover:bg-[#2f221b]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    清空记录
                  </button>
                ) : (
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="shrine-secondary-btn min-h-[44px] rounded-md px-2.5 text-xs whitespace-nowrap"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClearArchives();
                        setConfirmClear(false);
                      }}
                      className="shrine-primary-btn min-h-[44px] rounded-md px-2.5 text-xs whitespace-nowrap"
                    >
                      确认清空
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
