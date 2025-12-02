import React, { useState } from 'react';
import { Message } from '../types';
import { Check, CheckCheck, Copy } from 'lucide-react';

interface MessageBubbleProps {
  message: Message;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
  const isUser = message.sender === 'user';
  const [copied, setCopied] = useState(false);
  
  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(message.text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(err => {
      console.error('Failed to copy text: ', err);
    });
  };

  return (
    <div className={`flex w-full mb-2 group ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div 
        className={`max-w-[85%] md:max-w-[70%] rounded-2xl px-4 py-2 relative shadow-sm group ${
          isUser 
            ? 'bg-[#2b5278] text-white rounded-br-none' 
            : 'bg-[#182533] text-white rounded-bl-none'
        }`}
      >
        <div className="text-[15px] leading-snug whitespace-pre-wrap break-words">
          {message.text}
        </div>
        <div className="flex justify-between items-center mt-1 select-none gap-3">
          {/* Copy Button (only shows on hover or tap for non-user messages usually, but useful everywhere here) */}
          {!message.isTranslating && (
             <button 
               onClick={handleCopy}
               className="opacity-60 hover:opacity-100 transition-opacity p-0.5 active:scale-95"
               title="Copy text"
             >
               {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} className="text-gray-400" />}
             </button>
          )}
          
          <div className="flex items-center gap-1 ml-auto">
            <span className="text-xs text-gray-400 font-light">
              {formatTime(message.timestamp)}
            </span>
            {isUser && (
              <CheckCheck size={14} className="text-[#64d2ff]" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};