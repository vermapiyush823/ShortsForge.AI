'use client';

import React from 'react';
import { Calendar } from 'lucide-react';

export default function SchedulePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Schedule</h1>
        <p className="text-zinc-500 text-sm mt-1">Calendar view of upcoming and past uploads.</p>
      </div>

      <div className="glass-panel rounded-xl p-12 text-center">
        <Calendar size={48} className="mx-auto text-zinc-700 mb-4" />
        <h3 className="text-lg font-semibold text-white mb-2">Upload Calendar</h3>
        <p className="text-zinc-500 text-sm">
          Weekly calendar of uploads across channels and platforms with per-item status. Coming soon.
        </p>
      </div>
    </div>
  );
}
