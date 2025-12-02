import React, { useState, useRef, useEffect } from 'react';
import { Send, Paperclip, Mic, ArrowLeft, MoreVertical, Search, Check, Square, Loader2 } from 'lucide-react';
import { Message, BotState, TranslationMode } from '../types';
import { MessageBubble } from './MessageBubble';
import { createTranslationChat, transcribeAudio } from '../services/gemini';
import { GenerateContentResponse, Chat } from '@google/genai';

export const ChatInterface: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      text: "👋 Hi! I'm your translator.\n\nType or speak in English or Russian, and I'll translate it. Click the copy icon to paste the result into your group chat!",
      sender: 'bot',
      timestamp: new Date()
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [botState, setBotState] = useState<BotState>(BotState.IDLE);
  const [mode, setMode] = useState<TranslationMode>('auto');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  
  // Voice recording states
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  
  const chatSessionRef = useRef<Chat | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Initialize Telegram WebApp
  useEffect(() => {
    if (window.Telegram?.WebApp) {
      window.Telegram.WebApp.ready();
      try {
        window.Telegram.WebApp.expand();
      } catch (e) {
        console.log("Expand not supported");
      }
    }
  }, []);

  // Initialize chat session when mode changes
  useEffect(() => {
    chatSessionRef.current = createTranslationChat(mode);
  }, [mode]);

  // Handle click outside to close menu
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Auto-scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, botState]);

  // Auto-resize textarea
  const adjustTextareaHeight = () => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.min(textarea.scrollHeight, 128)}px`;
    }
  };

  useEffect(() => {
    adjustTextareaHeight();
  }, [inputText]);

  const handleSendMessage = async () => {
    if (!inputText.trim() || !chatSessionRef.current) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      text: inputText,
      sender: 'user',
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto'; // Reset height
    setBotState(BotState.TYPING);

    try {
      const resultStream = await chatSessionRef.current.sendMessageStream({ message: userMsg.text });
      
      let fullResponseText = '';
      const botMsgId = (Date.now() + 1).toString();
      
      // Add placeholder bot message
      setMessages(prev => [
        ...prev, 
        {
          id: botMsgId,
          text: '',
          sender: 'bot',
          timestamp: new Date(),
          isTranslating: true
        }
      ]);

      for await (const chunk of resultStream) {
        const chunkText = (chunk as GenerateContentResponse).text;
        if (chunkText) {
          fullResponseText += chunkText;
          setMessages(prev => 
            prev.map(msg => 
              msg.id === botMsgId 
                ? { ...msg, text: fullResponseText } 
                : msg
            )
          );
        }
      }
      
      // Finalize
      setMessages(prev => 
        prev.map(msg => 
          msg.id === botMsgId 
            ? { ...msg, isTranslating: false } 
            : msg
        )
      );
      
    } catch (error) {
      console.error("Translation error:", error);
      setMessages(prev => [
        ...prev,
        {
          id: Date.now().toString(),
          text: "Sorry, I encountered an error translating that. Please try again.",
          sender: 'bot',
          timestamp: new Date()
        }
      ]);
      // Re-initialize chat on error as a fallback
      chatSessionRef.current = createTranslationChat(mode);
    } finally {
      setBotState(BotState.IDLE);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const switchMode = (newMode: TranslationMode) => {
    setMode(newMode);
    setIsMenuOpen(false);
    
    // Add a system-like message to indicate mode switch
    const modeLabels = {
      'auto': 'Auto-Detect (Ru ⇄ En)',
      'ru_en': 'Russian → English',
      'en_ru': 'English → Russian'
    };
    
    setMessages(prev => [...prev, {
      id: Date.now().toString(),
      text: `Mode switched: ${modeLabels[newMode]}`,
      sender: 'bot',
      timestamp: new Date()
    }]);
  };

  const getModeLabel = () => {
    switch(mode) {
      case 'ru_en': return 'Ru → En';
      case 'en_ru': return 'En → Ru';
      default: return 'Auto ⇄';
    }
  };

  // --- Voice Logic ---

  const getSupportedMimeType = () => {
    const types = ['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/wav'];
    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }
    return ''; // fallback to default
  };

  const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = () => {
        const result = reader.result as string;
        resolve(result);
      };
      reader.onerror = reject;
    });
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = getSupportedMimeType();
      const options = mimeType ? { mimeType } : undefined;
      const mediaRecorder = new MediaRecorder(stream, options);

      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
         // Stop all tracks
         stream.getTracks().forEach(track => track.stop());
         
         const audioBlob = new Blob(audioChunksRef.current, { type: mimeType || 'audio/webm' });
         await processAudio(audioBlob, mimeType || 'audio/webm');
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Mic error", err);
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        text: "Could not access microphone. Please check permissions.",
        sender: 'bot',
        timestamp: new Date()
      }]);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const processAudio = async (blob: Blob, mimeType: string) => {
    setIsTranscribing(true);
    try {
      const base64Url = await blobToBase64(blob);
      const base64Data = base64Url.split(',')[1];
      const text = await transcribeAudio(base64Data, mimeType);
      
      if (text) {
        setInputText(text);
        // We do NOT auto-send, giving user a chance to correct transcription errors
      }
    } catch (e) {
      console.error("Transcription failed", e);
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        text: "Failed to transcribe audio.",
        sender: 'bot',
        timestamp: new Date()
      }]);
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleMicClick = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  return (
    <div className="flex flex-col h-screen w-full mx-auto bg-[#0e1621] relative overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-[#17212b] text-white z-10 shrink-0 shadow-md relative border-b border-[#0e1621]">
        <div className="flex items-center gap-4">
          <div className="flex flex-col">
            <h1 className="font-medium text-lg leading-tight">Translator</h1>
            <span className="text-xs text-[#64d2ff]">{getModeLabel()}</span>
          </div>
        </div>
        <div className="flex gap-4 text-gray-300 items-center">
          <button 
            onClick={() => setIsMenuOpen(!isMenuOpen)} 
            className={`transition-colors p-1 rounded-full ${isMenuOpen ? 'bg-[#2b5278] text-white' : 'hover:text-white'}`}
          >
            <MoreVertical size={22} />
          </button>
        </div>

        {/* Dropdown Menu */}
        {isMenuOpen && (
          <div 
            ref={menuRef}
            className="absolute top-14 right-2 w-56 bg-[#17212b] rounded-lg shadow-[0_4px_20px_rgba(0,0,0,0.5)] border border-[#0e1621] overflow-hidden z-50 py-1 origin-top-right animate-in fade-in zoom-in-95 duration-100"
          >
            <div className="px-4 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider">
              Translation Mode
            </div>
            <button 
              onClick={() => switchMode('auto')}
              className="w-full text-left px-4 py-3 hover:bg-[#232e3c] flex items-center justify-between transition-colors"
            >
              <span className="text-sm text-white">Auto (Ru ⇄ En)</span>
              {mode === 'auto' && <Check size={16} className="text-[#64d2ff]" />}
            </button>
            <button 
              onClick={() => switchMode('ru_en')}
              className="w-full text-left px-4 py-3 hover:bg-[#232e3c] flex items-center justify-between transition-colors"
            >
              <span className="text-sm text-white">Russian → English</span>
              {mode === 'ru_en' && <Check size={16} className="text-[#64d2ff]" />}
            </button>
            <button 
              onClick={() => switchMode('en_ru')}
              className="w-full text-left px-4 py-3 hover:bg-[#232e3c] flex items-center justify-between transition-colors"
            >
              <span className="text-sm text-white">English → Russian</span>
              {mode === 'en_ru' && <Check size={16} className="text-[#64d2ff]" />}
            </button>
          </div>
        )}
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto telegram-bg p-3">
        <div className="flex flex-col gap-1 min-h-full justify-end pb-2">
          {messages.map((msg) => (
            <MessageBubble key={msg.id} message={msg} />
          ))}

          {botState === BotState.TYPING && messages[messages.length - 1]?.sender === 'user' && (
            <div className="flex w-full mb-2 justify-start animate-pulse">
              <div className="bg-[#182533] text-gray-400 rounded-2xl rounded-bl-none px-4 py-3 text-sm italic">
                translating...
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Area */}
      <div className="bg-[#17212b] px-3 py-2 shrink-0 z-10 border-t border-[#0e1621]">
        <div className="flex items-end gap-2">
          <div className="flex-1 bg-[#0e1621] rounded-2xl flex items-center min-h-[44px] relative">
             {/* Loading Overlay for Transcription */}
             {isTranscribing && (
                <div className="absolute inset-0 bg-[#0e1621] rounded-2xl flex items-center px-4 gap-2 z-20">
                  <Loader2 size={18} className="text-[#64d2ff] animate-spin" />
                  <span className="text-gray-400 text-sm">Transcribing...</span>
                </div>
             )}
            <textarea
              ref={textareaRef}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={isRecording ? "Listening..." : "Message"}
              className={`w-full bg-transparent text-white placeholder-gray-500 px-4 py-2.5 outline-none resize-none overflow-hidden max-h-32 text-[16px] ${isRecording ? 'opacity-50' : ''}`}
              rows={1}
              style={{ minHeight: '44px' }}
              disabled={isRecording || isTranscribing}
            />
          </div>

          {inputText.trim() ? (
            <button 
              onClick={handleSendMessage}
              className="p-3 bg-[#5288c1] rounded-full text-white hover:bg-[#4674a5] transition-colors shadow-lg active:scale-95 transform duration-100 mb-[1px]"
            >
              <Send size={20} className="ml-0.5" />
            </button>
          ) : (
             <button 
               onClick={handleMicClick}
               className={`p-3 rounded-full transition-all duration-200 mb-[1px] ${
                 isRecording 
                   ? 'bg-red-500/20 text-red-500 hover:bg-red-500/30 animate-pulse' 
                   : 'bg-[#17212b] text-gray-400 hover:text-gray-200 hover:bg-[#232e3c]'
               }`}
             >
               {isRecording ? <Square size={24} fill="currentColor" /> : <Mic size={24} />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};