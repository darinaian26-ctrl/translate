import React from 'react';
import { ChatInterface } from './components/ChatInterface';

const App: React.FC = () => {
  return (
    <div className="flex justify-center items-center min-h-screen bg-[#0e1621]">
       {/* Background accent for desktop feel */}
      <div className="fixed inset-0 z-0 hidden lg:block bg-gradient-to-br from-[#1c262f] to-[#0e1621]" />
      
      {/* Container for the app */}
      <div className="relative z-10 w-full h-full lg:h-[85vh] lg:max-w-[450px] lg:rounded-xl overflow-hidden shadow-2xl lg:border lg:border-[#17212b]">
        <ChatInterface />
      </div>
      
      {/* Disclaimer / Info Footer for Desktop */}
      <div className="fixed bottom-4 right-4 z-0 text-gray-500 text-xs hidden lg:block text-right">
        <p>Gemini Powered Telegram Clone</p>
        <p>Bidirectional Russian ↔ English Translator</p>
      </div>
    </div>
  );
};

export default App;