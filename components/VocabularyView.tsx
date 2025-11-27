import React, { useState } from 'react';
import { VocabularyItem } from '../types';
import { Volume2, Trash2, Plus, BookOpen, CheckCircle, Circle, Archive } from 'lucide-react';

interface VocabularyViewProps {
  items: VocabularyItem[];
  onAdd: (text: string, note: string) => void;
  onDelete: (id: string) => void;
  onToggleComplete: (id: string) => void;
}

const VocabularyView: React.FC<VocabularyViewProps> = ({ items, onAdd, onDelete, onToggleComplete }) => {
  const [newWord, setNewWord] = useState('');
  const [newNote, setNewNote] = useState('');

  const handleSpeak = (text: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.9; 
    window.speechSynthesis.speak(utterance);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newWord.trim()) {
      onAdd(newWord.trim(), newNote.trim());
      setNewWord('');
      setNewNote('');
    }
  };

  const handleDeleteCompleted = () => {
      if(window.confirm("完了した単語をすべて削除しますか？")) {
          items.filter(i => i.isCompleted).forEach(i => onDelete(i.id));
      }
  };

  // Sort: Incomplete first (by date desc), then Completed (by date desc)
  const sortedItems = [...items].sort((a, b) => {
    if (a.isCompleted === b.isCompleted) {
        return b.timestamp - a.timestamp;
    }
    return a.isCompleted ? 1 : -1;
  });

  const activeCount = items.filter(i => !i.isCompleted).length;
  const completedCount = items.filter(i => i.isCompleted).length;

  return (
    <div className="flex flex-col h-full bg-slate-50">
      <div className="p-4 bg-white border-b border-slate-100 sticky top-0 z-10">
        <div className="flex justify-between items-center mb-4">
             <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <BookOpen className="text-indigo-600" size={24} />
                単語帳
            </h2>
            <div className="flex items-center gap-2">
                <span className="text-xs font-medium px-2 py-1 bg-indigo-50 text-indigo-600 rounded-full">
                    残り: {activeCount}
                </span>
                {completedCount > 0 && (
                     <button 
                        onClick={handleDeleteCompleted}
                        className="text-xs font-medium px-2 py-1 bg-slate-100 text-slate-500 rounded-full hover:bg-red-50 hover:text-red-500 transition-colors flex items-center gap-1"
                     >
                        <Trash2 size={12} />
                        完了を削除
                     </button>
                )}
            </div>
        </div>
        
        <form onSubmit={handleSubmit} className="flex flex-col gap-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
              placeholder="英単語・フレーズ"
              className="flex-1 px-4 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={!newWord.trim()}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg disabled:opacity-50 font-medium"
            >
              <Plus size={20} />
            </button>
          </div>
          <input
            type="text"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="意味・メモ（任意）"
            className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
          />
        </form>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {items.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-2">
            <BookOpen size={48} className="opacity-20" />
            <p className="text-sm">保存された単語はありません</p>
          </div>
        ) : (
          <>
            {sortedItems.map((item) => (
                <div
                key={item.id}
                onClick={() => onToggleComplete(item.id)}
                className={`p-4 rounded-xl shadow-sm border flex items-center justify-between cursor-pointer transition-all group ${
                    item.isCompleted 
                        ? 'bg-slate-50 border-slate-100' 
                        : 'bg-white border-slate-100 hover:border-indigo-200'
                }`}
                >
                <div className="flex items-start gap-3 flex-1">
                    <button 
                        className={`mt-1 shrink-0 transition-colors ${item.isCompleted ? 'text-emerald-500' : 'text-slate-300 group-hover:text-emerald-400'}`}
                    >
                        {item.isCompleted ? <CheckCircle size={20} /> : <Circle size={20} />}
                    </button>
                    
                    <div className="flex-1">
                        <p className={`font-semibold text-lg transition-all ${item.isCompleted ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
                            {item.text}
                        </p>
                        {item.note && (
                            <p className={`text-sm mt-0.5 transition-all ${item.isCompleted ? 'text-slate-300' : 'text-slate-500'}`}>{item.note}</p>
                        )}
                    </div>
                </div>
                
                <div className="flex items-center gap-1 ml-2">
                    <button
                    onClick={(e) => handleSpeak(item.text, e)}
                    className={`p-2 rounded-full transition-colors ${item.isCompleted ? 'text-slate-300' : 'text-indigo-500 hover:bg-indigo-50'}`}
                    title="発音を聞く"
                    >
                    <Volume2 size={20} />
                    </button>
                    <button
                    onClick={(e) => { e.stopPropagation(); onDelete(item.id); }}
                    className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
                    title="削除"
                    >
                    <Trash2 size={18} />
                    </button>
                </div>
                </div>
            ))}
            <p className="text-center text-xs text-slate-300 py-4">
                データはブラウザに自動保存されます
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export default VocabularyView;