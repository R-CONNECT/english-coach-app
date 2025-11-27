import React, { useEffect, useRef } from 'react';
import { TranscriptItem } from '../types';
import { User, Bot, Volume2, Lightbulb, ArrowRight, Languages } from 'lucide-react';

interface TranscriptProps {
  items: TranscriptItem[];
  readOnly?: boolean;
}

const Transcript: React.FC<TranscriptProps> = ({ items, readOnly = false }) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [items]);

  const speak = (text: string, lang: string = 'en-US') => {
    // Cancel current speech to prevent queue buildup
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  };

  // Parser to extract sections from the model's structured text
  const parseModelText = (text: string) => {
    // Regex matches the Spoken Headers: "Correct English:", "Advice:", "Reply:", "Meaning:"
    // Case insensitive to be robust
    const correctMatch = text.match(/Correct English:\s*([\s\S]*?)(?=Advice:|$)/i);
    const adviceMatch = text.match(/Advice:\s*([\s\S]*?)(?=Reply:|$)/i);
    const replyMatch = text.match(/Reply:\s*([\s\S]*?)(?=Meaning:|$)/i);
    const meaningMatch = text.match(/Meaning:\s*([\s\S]*?)(?=$)/i);

    // If we find at least a Reply or Correct English, treat as structured
    if (correctMatch || replyMatch) {
      return {
        isStructured: true,
        userTranslation: correctMatch ? correctMatch[1].trim() : null,
        point: adviceMatch ? adviceMatch[1].trim() : null,
        reply: replyMatch ? replyMatch[1].trim() : null,
        jpTranslation: meaningMatch ? meaningMatch[1].trim() : null,
        raw: text
      };
    }

    // Fallback for partial/unstructured text (e.g. greeting)
    return {
      isStructured: false,
      userTranslation: null,
      point: null,
      reply: text, // Treat whole text as reply
      jpTranslation: null,
      raw: text
    };
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-6 scrollbar-hide">
      {items.length === 0 && (
        <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4">
            {!readOnly ? (
                <>
                    <div className="p-4 bg-white rounded-full shadow-sm">
                        <Bot size={48} className="text-emerald-500" />
                    </div>
                    <p className="text-center max-w-xs leading-relaxed text-sm">
                    マイクをタップしてレッスンを開始しましょう。<br/>
                    <span className="text-xs text-slate-300 mt-2 block">
                        ※AIが翻訳、アドバイス、返答の順に話します
                    </span>
                    </p>
                </>
            ) : (
                <p className="text-sm">会話の履歴がありません。</p>
            )}
        </div>
      )}
      
      {items.map((item) => {
        const isUser = item.role === 'user';
        const parsed = !isUser ? parseModelText(item.text) : null;

        return (
          <div
            key={item.id}
            className={`flex gap-3 ${
              isUser ? 'flex-row-reverse' : 'flex-row'
            }`}
          >
            {/* Avatar */}
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-1 ${
                isUser
                  ? 'bg-indigo-100 text-indigo-600'
                  : 'bg-emerald-100 text-emerald-600'
              }`}
            >
              {isUser ? <User size={16} /> : <Bot size={16} />}
            </div>
            
            {/* Bubble Container */}
            <div className={`flex flex-col gap-2 max-w-[85%] ${isUser ? 'items-end' : 'items-start'}`}>
                
                {/* 1. User Bubble */}
                {isUser && (
                     <div className="bg-indigo-600 text-white px-5 py-3 rounded-2xl rounded-tr-none shadow-sm">
                        <p className="whitespace-pre-wrap leading-relaxed">{item.text}</p>
                     </div>
                )}

                {/* 2. Model Bubble (Complex) */}
                {!isUser && parsed && (
                    <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-none shadow-sm overflow-hidden w-full">
                        
                        {/* A. User Translation (if available) */}
                        {parsed.userTranslation && (
                            <div className="bg-slate-50 border-b border-slate-100 p-3">
                                <div className="flex items-center gap-2 mb-1 text-xs font-bold text-slate-400 uppercase tracking-wider">
                                    <Languages size={12} />
                                    Correct English
                                </div>
                                <div className="flex items-start gap-2">
                                    <p className="text-slate-800 font-medium text-sm flex-1">{parsed.userTranslation}</p>
                                    <button 
                                        onClick={() => speak(parsed.userTranslation!)}
                                        className="text-indigo-500 hover:text-indigo-700 p-1 bg-white rounded-full shadow-sm border border-slate-100 shrink-0"
                                        title="再生"
                                    >
                                        <Volume2 size={14} />
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* B. Checkpoint / Point */}
                        {parsed.point && (
                            <div className="bg-amber-50 border-b border-amber-100 p-3">
                                <div className="flex items-start gap-2">
                                    <Lightbulb size={16} className="text-amber-500 mt-0.5 shrink-0" />
                                    <div>
                                        <span className="text-xs font-bold text-amber-600 block mb-0.5">CHECKPOINT</span>
                                        <p className="text-sm text-slate-700 leading-relaxed">{parsed.point}</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* C. Main Reply */}
                        <div className="p-4">
                            {parsed.reply ? (
                                <div className="space-y-2">
                                    <div className="flex items-start gap-2">
                                        <p className="text-slate-800 leading-relaxed text-base flex-1">
                                            {parsed.reply}
                                            {item.isPartial && <span className="animate-pulse inline-block ml-1">...</span>}
                                        </p>
                                        {!item.isPartial && (
                                            <button 
                                                onClick={() => speak(parsed.reply!)}
                                                className="text-emerald-600 hover:text-emerald-700 p-1.5 bg-emerald-50 rounded-full hover:bg-emerald-100 transition-colors shrink-0"
                                                title="返答を再生"
                                            >
                                                <Volume2 size={18} />
                                            </button>
                                        )}
                                    </div>
                                    {parsed.jpTranslation && (
                                        <div className="mt-3 pt-2 border-t border-slate-100">
                                            <p className="text-xs text-slate-400 font-bold mb-1">MEANING</p>
                                            <p className="text-sm text-slate-600 leading-relaxed">
                                                {parsed.jpTranslation}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                // Fallback for raw text if parsing fails or incomplete
                                <p className="text-slate-800 leading-relaxed">
                                    {parsed.raw}
                                    {item.isPartial && <span className="animate-pulse">...</span>}
                                </p>
                            )}
                        </div>
                    </div>
                )}
            </div>
          </div>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
};

export default Transcript;