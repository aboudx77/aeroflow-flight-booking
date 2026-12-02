'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Clock, X } from 'lucide-react';

interface HoldCountdownTimerProps {
  initialSeconds: number;
  onExpire: () => void;
  onRelease: () => void;
  seatLabel: string;
}

export const HoldCountdownTimer: React.FC<HoldCountdownTimerProps> = ({
  initialSeconds,
  onExpire,
  onRelease,
  seatLabel,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    Math.max(0, initialSeconds)
  );
  const onExpireRef = useRef(onExpire);
  const expiredCalledRef = useRef(false);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          if (!expiredCalledRef.current) {
            expiredCalledRef.current = true;
            setTimeout(() => onExpireRef.current(), 0);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const progressPercent = Math.max(0, Math.min(100, (secondsLeft / 600) * 100));
  const isUrgent = secondsLeft < 120;

  return (
    <div
      role="timer"
      aria-live="polite"
      className={`relative overflow-hidden rounded-xl border bg-white p-4 transition-colors duration-200 shadow-[0_2px_10px_-6px_rgba(15,26,46,0.12)] ${
        isUrgent ? 'border-[#E84D22]' : 'border-[#0F1A2E]/15'
      }`}
    >
      {/* Bottom linear countdown track */}
      <div
        aria-hidden="true"
        className={`absolute bottom-0 left-0 h-1 transition-[width] duration-1000 ease-linear ${
          isUrgent ? 'bg-[#E84D22]' : 'bg-[#0F1A2E]'
        }`}
        style={{ width: `${progressPercent}%` }}
      />

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              isUrgent
                ? 'bg-[#E84D22]/12 text-[#E84D22]'
                : 'bg-[#F4F3EF] text-[#0F1A2E]'
            }`}
          >
            <Clock className="w-4 h-4" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-[#0F1A2E] truncate">
                {seatLabel} held
              </span>
              <span
                className={`font-mono text-[10px] font-semibold uppercase px-2 py-0.5 rounded-md ${
                  isUrgent
                    ? 'bg-[#E84D22]/12 text-[#E84D22]'
                    : 'bg-[#F4F3EF] text-[#4B5565]'
                }`}
              >
                10m Redis lock
              </span>
            </div>
            <p className="text-xs text-[#4B5565] mt-0.5 truncate">
              {isUrgent
                ? 'Expiring soon — confirm booking before release'
                : 'Reserved exclusively while you complete details'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`font-mono tabular-nums text-xl font-bold tracking-tight ${
              isUrgent ? 'text-[#E84D22]' : 'text-[#0F1A2E]'
            }`}
          >
            {formattedTime}
          </span>

          <button
            type="button"
            onClick={onRelease}
            title="Release all held seats"
            aria-label="Release all held seats"
            className="w-10 h-10 rounded-lg text-[#4B5565] hover:text-[#0F1A2E] hover:bg-[#F4F3EF] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
