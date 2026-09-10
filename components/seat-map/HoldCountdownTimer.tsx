'use client';

import React, { useEffect, useState } from 'react';
import { Clock, Radio, X } from 'lucide-react';

interface HoldCountdownTimerProps {
  initialSeconds: number;
  onExpire: () => void;
  onRelease: () => void;
  seatNumber: string;
}

export const HoldCountdownTimer: React.FC<HoldCountdownTimerProps> = ({
  initialSeconds,
  onExpire,
  onRelease,
  seatNumber,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(initialSeconds);

  useEffect(() => {
    setSecondsLeft(initialSeconds);
  }, [initialSeconds]);

  useEffect(() => {
    if (secondsLeft <= 0) {
      onExpire();
      return;
    }

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onExpire();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [secondsLeft, onExpire]);

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const progressPercent = Math.max(0, Math.min(100, (secondsLeft / 600) * 100));
  const isUrgent = secondsLeft < 120; // less than 2 minutes

  return (
    <div
      className={`relative overflow-hidden rounded-[10px] border p-4 transition-all duration-300 ${
        isUrgent
          ? 'bg-[#1c1815] border-[#d97a2c] shadow-[0_4px_20px_-8px_rgba(217,122,44,0.4)]'
          : 'bg-[#1c1815] border-[rgba(236,230,220,0.08)] shadow-[rgba(0,0,0,0.4)_0_1px_0_inset,rgba(0,0,0,0.5)_0_8px_24px_-12px]'
      }`}
      style={{
        borderLeft: '3px solid #d97a2c',
      }}
    >
      {/* Background Amber Progress Track */}
      <div
        className="absolute bottom-0 left-0 h-[2px] bg-[#d97a2c] transition-all duration-1000"
        style={{ width: `${progressPercent}%` }}
      />

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-[#262220] border border-[rgba(236,230,220,0.10)] flex items-center justify-center text-[#d97a2c]">
            {isUrgent ? (
              <Radio className="w-4 h-4 text-[#d97a2c] animate-pulse" />
            ) : (
              <Clock className="w-4 h-4 text-[#d97a2c]" />
            )}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="font-display-italic text-lg text-[#ece6dc]">
                Seat {seatNumber} Held
              </span>
              <span className="font-mono text-[9px] uppercase px-2 py-0.5 rounded-full bg-[rgba(217,122,44,0.14)] text-[#d97a2c] border border-[#d97a2c]/30">
                10m TTL
              </span>
            </div>
            <p className="text-xs text-[#8a8278] mt-0.5">
              {isUrgent
                ? 'Expiring soon — complete checkout before release'
                : 'Atomic lock active in Redis'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <span
              className={`font-mono text-2xl font-normal tracking-tight ${
                isUrgent ? 'text-[#d97a2c] font-bold' : 'text-[#ece6dc]'
              }`}
            >
              {formattedTime}
            </span>
          </div>

          <button
            type="button"
            onClick={onRelease}
            title="Release seat hold"
            className="p-1.5 rounded-full text-[#8a8278] hover:text-[#ece6dc] hover:bg-[#262220] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
