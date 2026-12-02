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
      className={cn(
        'p-3 bg-white text-[#0F1A2E] font-sans select-none rounded-xl',
        className
      )}
      classNames={{
        months: 'flex flex-col sm:flex-row gap-4',
        month: 'space-y-3',
        month_caption: 'flex justify-center pt-1 relative items-center mb-2',
        caption_label: 'text-xs font-mono font-semibold uppercase tracking-wider text-[#0F1A2E]',
        nav: 'flex items-center gap-1',
        button_previous:
          'absolute left-1 h-8 w-8 bg-[#F4F3EF] hover:bg-[#EAE8E2] text-[#0F1A2E] rounded-lg flex items-center justify-center transition-colors border border-[#0F1A2E]/10 cursor-pointer',
        button_next:
          'absolute right-1 h-8 w-8 bg-[#F4F3EF] hover:bg-[#EAE8E2] text-[#0F1A2E] rounded-lg flex items-center justify-center transition-colors border border-[#0F1A2E]/10 cursor-pointer',
        month_grid: 'w-full border-collapse space-y-1',
        weekdays: 'flex justify-between w-full border-b border-[#0F1A2E]/10 pb-2 mb-1',
        weekday: 'text-[#4B5565] w-9 font-mono text-[11px] uppercase text-center font-medium',
        weeks: 'w-full space-y-1',
        week: 'flex w-full justify-between mt-1',
        day: 'h-9 w-9 p-0 text-center text-xs font-mono tabular-nums relative flex items-center justify-center',
        day_button:
          'h-9 w-9 rounded-lg flex items-center justify-center text-xs font-mono tabular-nums text-[#0F1A2E] hover:bg-[#F4F3EF] transition-colors focus-visible:outline-2 focus-visible:outline-[#0F1A2E] cursor-pointer',
        selected:
          '!bg-[#E84D22] !text-white font-bold shadow-xs hover:!bg-[#D23F16]',
        today: 'ring-1 ring-[#0F1A2E]/40 font-semibold text-[#0F1A2E]',
        outside: 'text-[#4B5565]/40 opacity-50 hover:bg-transparent',
        disabled:
          '!text-[#4B5565]/35 !opacity-40 !cursor-not-allowed hover:!bg-transparent pointer-events-none line-through',
        hidden: 'invisible',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === 'left' ? (
            <ChevronLeft className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          ),
      }}
      {...props}
    />
  );
}
Calendar.displayName = 'Calendar';

export { Calendar };
