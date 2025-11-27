import React, { useState, useEffect, useRef, useCallback } from 'react';
import { LiveClient } from './services/liveClient';
import { TranscriptItem, ConnectionState, SavedSession, VocabularyItem } from './types';
import { Mic, Square, AlertCircle, RefreshCw, BookOpen, History, MessageCircle } from 'lucide-react';
import Visualizer from './components/Visualizer';
import Transcript from './components/Transcript';
import VocabularyView from './components/VocabularyView';
import HistoryView from './components/HistoryView';

const API_KEY = process.env.API_KEY || '';

type ViewState = 'live' | 'history' | 'vocab';

function App() {
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
  const [transcripts, setTranscripts] = useState<TranscriptItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [currentView, setCurrentView] = useState<ViewState>('live');

  // Persisted Data
  const [savedSessions, setSavedSessions] = useState<SavedSession[]>([]);
  const [vocabulary, setVocabulary] = useState<VocabularyItem[]>([]);
  
  // Refs
  const liveClientRef = useRef<LiveClient | null>(null);
  const currentInputRef = useRef<string>('');
  const currentOutputRef = useRef<string>('');

  // Load from LocalStorage on mount
  useEffect(() => {
    const savedSessionsData = localStorage.getItem('english_coach_sessions');
    const vocabularyData = localStorage.getItem('english_coach_vocab');
    
    if (savedSessionsData) {
        try {
            setSavedSessions(JSON.parse(savedSessionsData));
        } catch (e) {
            console.error("Failed to parse sessions", e);
        }
    }
    
    if (vocabularyData) {
        try {
            setVocabulary(JSON.parse(vocabularyData));
        } catch (e) {
            console.error("Failed to parse vocabulary", e);
        }
    }
  }, []);

  // Save to LocalStorage whenever data changes
  useEffect(() => {
      localStorage.setItem('english_coach_sessions', JSON.stringify(savedSessions));
  }, [savedSessions]);

  useEffect(() => {
      localStorage.setItem('english_coach_vocab', JSON.stringify(vocabulary));
  }, [vocabulary]);

  const disconnect = useCallback(async () => {
    if (liveClientRef.current) {
      await liveClientRef.current.disconnect();
      liveClientRef.current = null;
    }
    setConnectionState(ConnectionState.DISCONNECTED);
    
    // Save session to history if there's content
    setTranscripts(current => {
        if (current.length > 0) {
            const newSession: SavedSession = {
                id: Date.now().toString(),
                timestamp: Date.now(),
                transcripts: current
            };
            setSavedSessions(prev => [...prev, newSession]);
        }
        return []; // Clear current transcript
    });
    
    // Reset refs
    currentInputRef.current = '';
    currentOutputRef.current = '';

  }, []);

  const connect = useCallback(async () => {
    if (!API_KEY) {
      setError("APIキーが見つかりません。");
      return;
    }

    setConnectionState(ConnectionState.CONNECTING);
    setError(null);
    setTranscripts([]); // Ensure clean state

    const client = new LiveClient(API_KEY);
    liveClientRef.current = client;

    // Helper to commit current partial transcripts to history
    const commitTranscript = (role: 'user' | 'model', text: string) => {
        if (!text.trim()) return;
        setTranscripts(prev => {
            const filtered = prev.filter(p => !(p.role === role && p.isPartial));
            return [...filtered, {
                id: Date.now().toString() + Math.random(),
                role,
                text,
                isPartial: false,
                timestamp: Date.now()
            }];
        });
    };

    // Helper to update partial state
    const updatePartial = (role: 'user' | 'model', text: string) => {
        setTranscripts(prev => {
            const filtered = prev.filter(p => !(p.role === role && p.isPartial));
            return [...filtered, {
                id: 'partial-' + role,
                role,
                text,
                isPartial: true,
                timestamp: Date.now()
            }];
        });
    };

    try {
      await client.connect(
        (message) => {
           const serverContent = message.serverContent;
           
           if (serverContent?.inputTranscription) {
               const text = serverContent.inputTranscription.text;
               if (text) {
                   currentInputRef.current += text;
                   updatePartial('user', currentInputRef.current);
               }
           }

           if (serverContent?.outputTranscription) {
               const text = serverContent.outputTranscription.text;
               if (text) {
                   currentOutputRef.current += text;
                   updatePartial('model', currentOutputRef.current);
               }
           }

           if (serverContent?.turnComplete) {
               if (currentInputRef.current) {
                   commitTranscript('user', currentInputRef.current);
                   currentInputRef.current = '';
               }
               if (currentOutputRef.current) {
                    commitTranscript('model', currentOutputRef.current);
                    currentOutputRef.current = '';
               }
           }
           
           if (serverContent?.interrupted) {
               if (currentOutputRef.current) {
                   commitTranscript('model', currentOutputRef.current + " -- [中断]");
                   currentOutputRef.current = '';
               }
           }
        },
        () => {
             setConnectionState((prev) => {
                 if(prev !== ConnectionState.DISCONNECTED) {
                     return ConnectionState.DISCONNECTED;
                 }
                 return prev;
             });
        },
        (err) => {
          console.error(err);
          setError(err.message);
          setConnectionState(ConnectionState.ERROR);
          disconnect(); // Ensure cleanup
        }
      );
      setConnectionState(ConnectionState.CONNECTED);
    } catch (e) {
      console.error(e);
      setError("Gemini Live APIへの接続に失敗しました。");
      setConnectionState(ConnectionState.ERROR);
    }
  }, [disconnect]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (liveClientRef.current) {
        liveClientRef.current.disconnect();
      }
    };
  }, []);

  const handleAddVocab = (text: string, note: string) => {
      const newItem: VocabularyItem = {
          id: Date.now().toString(),
          text,
          note,
          timestamp: Date.now(),
          isCompleted: false
      };
      setVocabulary(prev => [...prev, newItem]);
  };

  const handleDeleteVocab = (id: string) => {
      setVocabulary(prev => prev.filter(item => item.id !== id));
  };

  const handleToggleVocab = (id: string) => {
      setVocabulary(prev => prev.map(item => 
          item.id === id ? { ...item, isCompleted: !item.isCompleted } : item
      ));
  };

  return (
    <div className="flex flex-col h-full max-w-md mx-auto bg-slate-50 relative shadow-2xl overflow-hidden md:rounded-xl md:my-8 md:h-[90vh] md:border md:border-slate-200">
      
      {/* Dynamic Header based on View */}
      {currentView === 'live' && (
        <header className="bg-white border-b border-slate-100 p-4 flex items-center justify-between z-10 shrink-0">
            <div>
                <h1 className="text-xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
                    <span className="text-2xl">🇬🇧</span> 英会話コーチ
                </h1>
                <p className="text-xs text-slate-500 font-medium">Powered by Gemini 2.5 Live</p>
            </div>
            <div className="flex items-center gap-2">
                {connectionState === ConnectionState.CONNECTED && (
                    <span className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full text-xs font-semibold border border-emerald-100">
                        <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                        </span>
                        Live
                    </span>
                )}
            </div>
        </header>
      )}

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden relative flex flex-col">
          {currentView === 'live' && (
              <>
                <Transcript items={transcripts} />
                
                {/* Error Banner */}
                {error && (
                    <div className="mx-4 mt-4 p-3 bg-red-50 border border-red-100 text-red-600 rounded-lg text-sm flex items-start gap-2 absolute top-0 left-0 right-0 z-20">
                        <AlertCircle size={16} className="mt-0.5 shrink-0" />
                        <p>{error}</p>
                    </div>
                )}

                {/* Live Control Area */}
                <div className="p-6 bg-white border-t border-slate-100 mt-auto shrink-0">
                    <div className="flex flex-col items-center gap-6">
                        {/* Visualizer */}
                        <div className={`h-12 w-full flex items-center justify-center transition-opacity duration-500 ${connectionState === ConnectionState.CONNECTED ? 'opacity-100' : 'opacity-0'}`}>
                            {connectionState === ConnectionState.CONNECTED && (
                                <Visualizer isActive={true} role={transcripts.find(t => t.isPartial)?.role || 'idle'} />
                            )}
                        </div>

                        {/* Main Button */}
                        {connectionState === ConnectionState.DISCONNECTED || connectionState === ConnectionState.ERROR ? (
                            <button
                            onClick={connect}
                            disabled={connectionState === ConnectionState.CONNECTING}
                            className="group relative flex items-center justify-center w-20 h-20 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-200 transition-all hover:scale-105 active:scale-95 disabled:opacity-70 disabled:hover:scale-100"
                            >
                            {connectionState === ConnectionState.CONNECTING ? (
                                <RefreshCw className="animate-spin" size={32} />
                            ) : (
                                <Mic size={32} className="group-hover:text-indigo-100" />
                            )}
                            </button>
                        ) : (
                            <button
                            onClick={disconnect}
                            className="group flex items-center justify-center w-20 h-20 rounded-full bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-200 transition-all hover:scale-105 active:scale-95"
                            >
                            <Square size={28} fill="currentColor" />
                            </button>
                        )}

                        <p className="text-sm font-medium text-slate-400">
                            {connectionState === ConnectionState.DISCONNECTED && "タップして会話を開始"}
                            {connectionState === ConnectionState.CONNECTING && "接続中..."}
                            {connectionState === ConnectionState.CONNECTED && "聞いています..."}
                            {connectionState === ConnectionState.ERROR && "接続エラー"}
                        </p>
                    </div>
                </div>
              </>
          )}

          {currentView === 'history' && (
              <HistoryView sessions={savedSessions} />
          )}

          {currentView === 'vocab' && (
              <VocabularyView 
                items={vocabulary} 
                onAdd={handleAddVocab} 
                onDelete={handleDeleteVocab} 
                onToggleComplete={handleToggleVocab}
              />
          )}
      </div>

      {/* Bottom Navigation */}
      <nav className="bg-white border-t border-slate-200 flex items-center justify-around px-2 py-2 shrink-0 z-20">
         <button 
            onClick={() => setCurrentView('live')}
            className={`flex flex-col items-center gap-1 p-2 rounded-lg w-full transition-colors ${currentView === 'live' ? 'text-indigo-600 bg-indigo-50' : 'text-slate-400 hover:bg-slate-50'}`}
         >
             <MessageCircle size={24} strokeWidth={currentView === 'live' ? 2.5 : 2} />
             <span className="text-[10px] font-medium">レッスン</span>
         </button>
         
         <button 
            onClick={() => setCurrentView('history')}
            className={`flex flex-col items-center gap-1 p-2 rounded-lg w-full transition-colors ${currentView === 'history' ? 'text-indigo-600 bg-indigo-50' : 'text-slate-400 hover:bg-slate-50'}`}
         >
             <History size={24} strokeWidth={currentView === 'history' ? 2.5 : 2} />
             <span className="text-[10px] font-medium">履歴</span>
         </button>

         <button 
            onClick={() => setCurrentView('vocab')}
            className={`flex flex-col items-center gap-1 p-2 rounded-lg w-full transition-colors ${currentView === 'vocab' ? 'text-indigo-600 bg-indigo-50' : 'text-slate-400 hover:bg-slate-50'}`}
         >
             <BookOpen size={24} strokeWidth={currentView === 'vocab' ? 2.5 : 2} />
             <span className="text-[10px] font-medium">単語帳</span>
         </button>
      </nav>

    </div>
  );
}

export default App;