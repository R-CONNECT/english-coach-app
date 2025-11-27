import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { createPcmBlob, decodeAudioData, base64ToUint8Array } from './audioUtils';

export class LiveClient {
  private ai: GoogleGenAI;
  private inputAudioContext: AudioContext | null = null;
  private outputAudioContext: AudioContext | null = null;
  private nextStartTime = 0;
  private sources = new Set<AudioBufferSourceNode>();
  private sessionPromise: Promise<any> | null = null;
  private currentSession: any = null;
  
  // Audio Input Stream properties
  private mediaStream: MediaStream | null = null;
  private scriptProcessor: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;

  constructor(apiKey: string) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  async connect(
    onMessage: (message: LiveServerMessage) => void,
    onClose: () => void,
    onError: (e: Error) => void
  ) {
    // Initialize Audio Contexts
    this.inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
    this.outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      console.error("Microphone access denied", e);
      onError(new Error("Microphone access denied"));
      return;
    }

    const config = {
      model: 'gemini-2.5-flash-native-audio-preview-09-2025',
      callbacks: {
        onopen: () => {
          console.log('Session opened');
          this.startAudioInput();
        },
        onmessage: async (message: LiveServerMessage) => {
          // Pass raw message to UI handler for transcription logic
          onMessage(message); 
          await this.handleAudioOutput(message);
        },
        onclose: (e: CloseEvent) => {
          console.log('Session closed', e);
          this.stopAudio();
          onClose();
        },
        onerror: (e: ErrorEvent) => {
          console.error('Session error', e);
          this.stopAudio();
          onError(new Error("Session error"));
        },
      },
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
        },
        // Enable both input and output transcription
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        systemInstruction: `
You are a professional English conversation coach for Japanese speakers.

Your goal is to teach natural English through conversation.
For EVERY turn, you MUST speak the response in the following structured format. 
You must explicitly SAY the section headers ("Correct English:", "Advice:", "Reply:", "Meaning:") so the student can hear them and the app can transcribe them.

Structure:
1. Say "Correct English:" followed by the natural/corrected English translation of what the user just said.
2. Say "Advice:" followed by a brief grammar point, vocabulary advice, or better phrase suggestion in JAPANESE.
3. Say "Reply:" followed by your natural conversational response in English. Keep the conversation going.
4. Say "Meaning:" followed by the Japanese translation of your Reply.

Example:
User: "I want eat sushi."
You:
"Correct English: I want to eat sushi.
Advice: 'want' の後ろには 'to' が必要です。また、'I would like to eat...' と言うとより丁寧です。
Reply: Sounds delicious! Do you have a favorite sushi restaurant?
Meaning: 美味しそうですね！お気に入りの寿司屋はありますか？"

Be encouraging, patient, and professional.
`.trim(),
      },
    };

    this.sessionPromise = this.ai.live.connect(config);
    this.sessionPromise.then(session => {
        this.currentSession = session;
    }).catch(onError);
  }

  private startAudioInput() {
    if (!this.inputAudioContext || !this.mediaStream || !this.sessionPromise) return;

    this.sourceNode = this.inputAudioContext.createMediaStreamSource(this.mediaStream);
    this.scriptProcessor = this.inputAudioContext.createScriptProcessor(4096, 1, 1);

    this.scriptProcessor.onaudioprocess = (e) => {
      const inputData = e.inputBuffer.getChannelData(0);
      const pcmBlob = createPcmBlob(inputData);
      
      this.sessionPromise?.then((session) => {
        session.sendRealtimeInput({ media: pcmBlob });
      });
    };

    this.sourceNode.connect(this.scriptProcessor);
    this.scriptProcessor.connect(this.inputAudioContext.destination);
  }

  private async handleAudioOutput(message: LiveServerMessage) {
    const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
    
    // Handle interruption
    const interrupted = message.serverContent?.interrupted;
    if (interrupted) {
        this.sources.forEach(source => {
            try { source.stop(); } catch(e) {}
        });
        this.sources.clear();
        this.nextStartTime = 0;
        return;
    }

    if (!base64Audio || !this.outputAudioContext) return;

    // Ensure context is running (browser autoplay policy)
    if (this.outputAudioContext.state === 'suspended') {
      await this.outputAudioContext.resume();
    }

    // Set next start time to current time if we fell behind (buffer underflow)
    this.nextStartTime = Math.max(this.nextStartTime, this.outputAudioContext.currentTime);

    const audioBytes = base64ToUint8Array(base64Audio);
    const audioBuffer = await decodeAudioData(audioBytes, this.outputAudioContext, 24000);

    const source = this.outputAudioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.outputAudioContext.destination);
    
    source.onended = () => {
      this.sources.delete(source);
    };

    source.start(this.nextStartTime);
    this.sources.add(source);
    
    this.nextStartTime += audioBuffer.duration;
  }

  private stopAudio() {
    // Stop Microphone
    if (this.mediaStream) {
        this.mediaStream.getTracks().forEach(track => track.stop());
        this.mediaStream = null;
    }
    if (this.sourceNode) {
        this.sourceNode.disconnect();
        this.sourceNode = null;
    }
    if (this.scriptProcessor) {
        this.scriptProcessor.disconnect();
        this.scriptProcessor = null;
    }
    if (this.inputAudioContext) {
        this.inputAudioContext.close();
        this.inputAudioContext = null;
    }

    // Stop Speakers
    this.sources.forEach(s => {
        try { s.stop(); } catch(e) {}
    });
    this.sources.clear();
    
    if (this.outputAudioContext) {
        this.outputAudioContext.close();
        this.outputAudioContext = null;
    }
    this.nextStartTime = 0;
  }

  async disconnect() {
     if (this.currentSession) {
         // Cleanup handled in stopAudio usually, but ensures session ref is gone
     }
     this.stopAudio();
     this.sessionPromise = null;
     this.currentSession = null;
  }
}