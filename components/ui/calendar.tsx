'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import { cn } from '@/lib/utils';

export type CalendarProps = React.ComponentProps<typeof DayPicker>;

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: CalendarProps) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn('p-3 bg-[#1c1815] text-[#ece6dc] font-sans select-none rounded-2xl', className)}
      classNames={{
        months: 'flex flex-col sm:flex-row gap-4',
        month: 'space-y-3',
        month_caption: 'flex justify-center pt-1 relative items-center mb-2',
        caption_label: 'text-xs font-mono uppercase tracking-widest text-[#ece6dc]',
        nav: 'flex items-center gap-1',
        button_previous:
          'absolute left-1 h-7 w-7 bg-[#262220] hover:bg-[#2e2926] text-[#8a8278] hover:text-[#ece6dc] rounded-md flex items-center justify-center transition-colors border border-[rgba(236,230,220,0.08)] cursor-pointer',
        button_next:
          'absolute right-1 h-7 w-7 bg-[#262220] hover:bg-[#2e2926] text-[#8a8278] hover:text-[#ece6dc] rounded-md flex items-center justify-center transition-colors border border-[rgba(236,230,220,0.08)] cursor-pointer',
        month_grid: 'w-full border-collapse space-y-1',
        weekdays: 'flex justify-between w-full border-b border-[rgba(236,230,220,0.08)] pb-1.5 mb-1',
        weekday: 'text-[#8a8278] w-8 font-mono text-[10px] uppercase text-center',
        weeks: 'w-full space-y-1',
        week: 'flex w-full justify-between mt-1',
        day: 'h-8 w-8 p-0 text-center text-xs font-mono relative flex items-center justify-center',
        day_button:
          'h-8 w-8 rounded-md flex items-center justify-center text-xs font-mono text-[#ece6dc] hover:bg-[#262220] hover:text-[#d97a2c] transition-colors focus:outline-none focus:ring-1 focus:ring-[#d97a2c] cursor-pointer',
        selected:
          '!bg-[#d97a2c] !text-[#15110e] font-bold shadow-md hover:!bg-[#d97a2c]',
        today: 'border border-[#d97a2c]/60 text-[#d97a2c]',
        outside: 'text-[#8a8278]/30 opacity-40 hover:bg-transparent cursor-default',
        disabled: 'text-[#8a8278]/20 opacity-30 cursor-not-allowed hover:bg-transparent',
        hidden: 'invisible',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === 'left' ? (
            <ChevronLeft className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          ),
      }}
      {...props}
    />
  );
}
Calendar.displayName = 'Calendar';

export { Calendar };
