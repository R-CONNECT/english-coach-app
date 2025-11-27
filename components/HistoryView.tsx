import React, { useState } from 'react';
import { SavedSession, TranscriptItem } from '../types';
import { History, ChevronLeft, Calendar, MessageSquare, Clock } from 'lucide-react';
import Transcript from './Transcript';

interface HistoryViewProps {
  sessions: SavedSession[];
}

const HistoryView: React.FC<HistoryViewProps> = ({ sessions }) => {
  const [selectedSession, setSelectedSession] = useState<SavedSession | null>(null);

  if (selectedSession) {
    return (
      <div className="flex flex-col h-full bg-slate-50">
        <div className="flex items-center gap-2 p-4 bg-white border-b border-slate-100">
          <button 
            onClick={() => setSelectedSession(null)}
            className="p-2 -ml-2 hover:bg-slate-100 rounded-full text-slate-600"
          >
            <ChevronLeft size={24} />
          </button>
          <div className="flex-1">
            <h2 className="font-bold text-slate-800">レッスンの復習</h2>
            <p className="text-xs text-slate-500">
                {new Date(selectedSession.timestamp).toLocaleString('ja-JP')}
            </p>
          </div>
        </div>
        <Transcript items={selectedSession.transcripts} readOnly={true} />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-50">
      <div className="p-4 bg-white border-b border-slate-100 sticky top-0 z-10">
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <History className="text-indigo-600" size={24} />
          レッスン履歴
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {sessions.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-2">
            <History size={48} className="opacity-20" />
            <p className="text-sm">履歴はまだありません</p>
          </div>
        ) : (
          <>
            {sessions.slice().sort((a,b) => b.timestamp - a.timestamp).map((session) => {
                const lastMessage = session.transcripts
                    .filter(t => t.role === 'model')
                    .pop()?.text || "No content";
                const preview = lastMessage.slice(0, 60) + (lastMessage.length > 60 ? "..." : "");
                
                // Calculate duration if possible (first to last timestamp)
                const duration = session.transcripts.length > 1 
                    ? Math.round((session.transcripts[session.transcripts.length-1].timestamp - session.transcripts[0].timestamp) / 1000)
                    : 0;

                const formatDuration = (sec: number) => {
                    const m = Math.floor(sec / 60);
                    const s = sec % 60;
                    return `${m}分${s.toString().padStart(2, '0')}秒`;
                };

                return (
                <button
                    key={session.id}
                    onClick={() => setSelectedSession(session)}
                    className="w-full bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex flex-col gap-2 hover:bg-indigo-50/30 transition-colors text-left group"
                >
                    <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 bg-slate-100 px-2 py-1 rounded-md">
                        <Calendar size={12} />
                        {new Date(session.timestamp).toLocaleDateString('ja-JP')}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                        <Clock size={12} />
                        {formatDuration(duration)}
                    </div>
                    </div>
                    
                    <div className="flex items-start gap-3 mt-1">
                        <div className="bg-indigo-100 p-2 rounded-full text-indigo-600 shrink-0">
                            <MessageSquare size={16} />
                        </div>
                        <div>
                            <p className="text-sm text-slate-700 line-clamp-2 leading-relaxed">
                                {preview}
                            </p>
                        </div>
                    </div>
                </button>
                );
            })}
             <p className="text-center text-xs text-slate-300 py-4">
                履歴はブラウザに自動保存されます
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export default HistoryView;