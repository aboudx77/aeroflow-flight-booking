'use client';

import React from 'react';
import { Printer } from 'lucide-react';

export const PrintBoardingPassButton: React.FC = () => {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="ae-btn-secondary min-h-[44px] px-6 py-3 text-sm gap-2 print:hidden"
    >
      <Printer className="w-4 h-4" />
      <span>Print Boarding Pass</span>
    </button>
  );
};
