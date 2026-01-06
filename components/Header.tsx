
import React from 'react';

const Header: React.FC = () => {
  return (
    <header className="z-50 w-full glass-panel border-b border-white/5 py-2 px-4 flex items-center justify-between h-14 shrink-0">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 anime-gradient rounded-lg flex items-center justify-center shadow-lg">
          <i className="fa-solid fa-wand-magic-sparkles text-white text-[12px]"></i>
        </div>
        <h1 className="text-sm font-bold tracking-tight text-white leading-none">
          MoeGen <span className="text-pink-500 text-[10px]">LAB</span>
        </h1>
      </div>
      
      <div className="flex items-center gap-3">
        <div className="h-7 w-7 rounded-full bg-white/5 border border-white/10 flex items-center justify-center cursor-pointer">
          <i className="fa-solid fa-user text-[10px] text-zinc-500"></i>
        </div>
      </div>
    </header>
  );
};

export default Header;
