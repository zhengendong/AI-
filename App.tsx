
import React, { useState, useRef, useEffect } from 'react';
import Header from './components/Header';
import ImageUploader from './components/ImageUploader';
import { enhanceCreativePrompt, generateCreativeImage } from './services/geminiService';
import { AppPhase, GenerationState, Session, SessionItem } from './types';

const App: React.FC = () => {
  const [phase, setPhase] = useState<AppPhase>('LOBBY');
  const [baseImages, setBaseImages] = useState<string[]>([]);
  const [baseWeights, setBaseWeights] = useState<number[]>([]);
  const [currentSession, setCurrentSession] = useState<Session | null>(null);
  const [historySessions, setHistorySessions] = useState<Session[]>([]);
  
  const [genState, setGenState] = useState<GenerationState>({
    prompt: '',
    enhancedPrompt: '',
    isGenerating: false,
    mode: 'DUAL', // 内部统一使用 DUAL 逻辑
  });

  const [transientRef, setTransientRef] = useState<string | null>(null);
  const [showCurrentPromptModal, setShowCurrentPromptModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showBaseRefModal, setShowBaseRefModal] = useState(false);
  const [viewingHistorySession, setViewingHistorySession] = useState<Session | null>(null);
  
  const [previewImage, setPreviewImage] = useState<{url: string, title?: string, prompt?: string} | null>(null);
  
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        left: scrollRef.current.scrollWidth,
        behavior: 'smooth'
      });
    }
  }, [currentSession?.items.length, genState.isGenerating]);

  const startSession = () => {
    if (baseImages.length === 0) return;
    setCurrentSession({
      id: "DIR-" + Math.random().toString(36).substring(2, 6).toUpperCase(),
      baseCharacters: baseImages,
      baseWeights: baseWeights,
      items: [],
      startTime: Date.now()
    });
    setPhase('SESSION');
  };

  const handleEndSession = () => {
    if (currentSession && currentSession.items.length > 0) {
      setHistorySessions(prev => [currentSession, ...prev]);
    }
    setPhase('LOBBY');
    setCurrentSession(null);
    setTransientRef(null);
    setBaseImages([]);
    setBaseWeights([]);
    setGenState({
      prompt: '',
      enhancedPrompt: '',
      isGenerating: false,
      mode: 'DUAL',
    });
  };

  const continueFromHistory = (session: Session) => {
    setBaseImages([...session.baseCharacters]);
    setBaseWeights([...session.baseWeights]);
    setViewingHistorySession(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGenerate = async () => {
    if (!currentSession || !genState.prompt.trim() || genState.isGenerating) return;
    setGenState(prev => ({ ...prev, isGenerating: true, error: undefined }));
    try {
      const lastItem = currentSession.items[currentSession.items.length - 1];
      const enhanced = await enhanceCreativePrompt(
        genState.prompt,
        'DUAL', // 统一使用全量分析逻辑
        currentSession.baseCharacters,
        currentSession.baseWeights,
        lastItem?.enhancedPrompt,
        lastItem?.imageUrl,
        transientRef
      );
      setGenState(prev => ({ ...prev, enhancedPrompt: enhanced }));

      // 统一引用源逻辑：角色 DNA + 上一帧背景 + 临时参考图
      const refs: { type: 'CHARACTER' | 'PREVIOUS' | 'TRANSIENT', data: string }[] = [];
      
      // 1. 始终提供角色 DNA
      currentSession.baseCharacters.forEach(img => refs.push({ type: 'CHARACTER', data: img }));
      
      // 2. 如果有上一帧，始终作为环境/服装参考
      if (lastItem) {
        refs.push({ type: 'PREVIOUS', data: lastItem.imageUrl });
      }
      
      // 3. 如果有上传临时参考图，始终作为最高级动作参考
      if (transientRef) {
        refs.push({ type: 'TRANSIENT', data: transientRef });
      }

      const result = await generateCreativeImage(enhanced, refs, "9:16");

      const newItem: SessionItem = {
        id: Math.random().toString(36).substring(7).toUpperCase(),
        imageUrl: result,
        prompt: genState.prompt,
        enhancedPrompt: enhanced,
        timestamp: Date.now()
      };
      setCurrentSession(prev => prev ? { ...prev, items: [...prev.items, newItem] } : null);
      setGenState(prev => ({ ...prev, isGenerating: false, prompt: '' }));
      setTransientRef(null);
    } catch (err: any) {
      setGenState(prev => ({ ...prev, isGenerating: false, error: err.message || "生成失败" }));
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert("已复制到剪贴板");
  };

  return (
    <div className="h-screen w-screen bg-black text-white flex flex-col font-sans overflow-hidden select-none">
      {phase === 'LOBBY' ? (
        <div className="flex-1 flex flex-col overflow-y-auto custom-scrollbar bg-[#050505]">
          <Header />
          <main className="max-w-4xl mx-auto px-6 py-10 space-y-12">
            <div className="text-center space-y-3">
              <h2 className="text-5xl font-black italic tracking-tighter">MoeGen <span className="anime-gradient text-transparent bg-clip-text">导演台</span></h2>
              <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-[0.5em]">角色一致性二创实验室</p>
            </div>

            <div className="glass-panel p-8 rounded-[3rem] border border-white/5 shadow-2xl">
              <ImageUploader images={baseImages} setImages={setBaseImages} weights={baseWeights} setWeights={setBaseWeights} onImageClick={(url) => setPreviewImage({url, title: "原案角色预览"})} />
              <button 
                disabled={baseImages.length === 0}
                onClick={startSession}
                className="mt-8 w-full py-5 rounded-2xl bg-white text-black font-black uppercase tracking-widest text-xs hover:shadow-[0_0_30px_rgba(255,255,255,0.2)] transition-all active:scale-95"
              >
                开启创作任务
              </button>
            </div>

            {historySessions.length > 0 && (
              <div className="space-y-6 pb-20">
                <div className="flex items-center gap-4 opacity-30">
                  <div className="h-px flex-1 bg-white"></div>
                  <span className="text-[10px] font-black uppercase tracking-[0.3em]">过往创作轮次</span>
                  <div className="h-px flex-1 bg-white"></div>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                  {historySessions.map((sess) => {
                    const lastItem = sess.items[sess.items.length - 1];
                    return (
                      <div 
                        key={sess.id} 
                        onClick={() => setViewingHistorySession(sess)}
                        className="glass-panel p-4 rounded-3xl border border-white/5 group cursor-pointer hover:border-pink-500/50 transition-all flex flex-col gap-3 active:scale-95"
                      >
                        <div className="aspect-[9/16] rounded-2xl overflow-hidden bg-zinc-900 shadow-xl border border-white/5 relative">
                          <img src={lastItem?.imageUrl} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-4">
                            <span className="text-[8px] font-black uppercase tracking-widest text-pink-500">点击查看详情</span>
                          </div>
                        </div>
                        <div className="flex justify-between items-center px-1">
                          <span className="text-[9px] font-mono text-zinc-400 font-bold">{sess.id}</span>
                          <span className="text-[9px] text-zinc-500 font-black uppercase tracking-tighter">{sess.items.length} 镜头</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </main>
        </div>
      ) : (
        <div className="flex-1 flex flex-col h-full bg-[#020202]">
          <header className="h-16 shrink-0 border-b border-white/10 px-6 flex items-center justify-between glass-panel z-50">
            <button 
              type="button"
              onClick={handleEndSession}
              className="px-4 py-2 bg-red-600/15 border border-red-500/30 text-red-500 rounded-xl text-[10px] font-black hover:bg-red-600 hover:text-white transition-all active:scale-90 flex items-center gap-2"
            >
              <i className="fa-solid fa-power-off"></i>
              <span>结束</span>
            </button>
            
            <button 
              onClick={() => setShowBaseRefModal(true)}
              className="px-5 py-2.5 bg-zinc-900 border border-white/10 text-white rounded-2xl text-[10px] font-black flex items-center gap-3 hover:border-pink-500/50 transition-all active:scale-90 shadow-xl"
            >
              <i className="fa-solid fa-images text-pink-500"></i>
              <span className="uppercase tracking-widest">角色原案</span>
            </button>

            <span className="text-[10px] font-mono text-zinc-600 tracking-wider hidden xs:inline">{currentSession?.id}</span>
          </header>

          <main className="flex-1 relative flex items-center overflow-hidden">
            <div 
              ref={scrollRef}
              className="absolute inset-0 flex flex-nowrap items-center overflow-x-auto snap-x snap-mandatory gap-8 custom-scrollbar scroll-smooth px-[12vw]"
            >
              <div className="shrink-0 w-[2vw]"></div>
              {currentSession?.items.map((item) => (
                <div key={item.id} className="h-[75vh] max-h-[85%] aspect-[9/16] shrink-0 snap-center flex items-center justify-center">
                  <div 
                    onClick={() => setPreviewImage({url: item.imageUrl, title: `分镜预览: SHOT_${item.id}`, prompt: item.prompt})}
                    className="w-full h-full rounded-[2.5rem] overflow-hidden border border-white/10 shadow-[0_40px_100px_-20px_rgba(0,0,0,1)] bg-zinc-900 relative ring-1 ring-white/5 group cursor-zoom-in active:scale-95 transition-transform"
                  >
                    <img src={item.imageUrl} className="w-full h-full object-cover" loading="lazy" />
                  </div>
                </div>
              ))}
              {genState.isGenerating && (
                <div className="h-[75vh] max-h-[85%] aspect-[9/16] shrink-0 snap-center flex items-center justify-center">
                  <div className="w-full h-full rounded-[2.5rem] border-2 border-dashed border-pink-500/20 bg-pink-500/[0.03] flex flex-col items-center justify-center gap-4 animate-pulse">
                    <div className="w-12 h-12 border-2 border-pink-500/20 border-t-pink-500 rounded-full animate-spin"></div>
                    <span className="text-[10px] font-black text-pink-500 tracking-[0.3em] uppercase">渲染分镜中...</span>
                  </div>
                </div>
              )}
              <div className="shrink-0 w-[2vw]"></div>
            </div>
          </main>

          <footer className="shrink-0 p-6 pt-4 pb-8 glass-panel border-t border-white/10 bg-black/90 backdrop-blur-3xl z-40">
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="relative group">
                <textarea 
                  value={genState.prompt}
                  onChange={(e) => setGenState(p => ({...p, prompt: e.target.value}))}
                  onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleGenerate()}
                  placeholder="下达导演指令..."
                  className="w-full h-24 bg-zinc-900/60 border border-white/5 rounded-[1.5rem] px-6 py-4 text-xs resize-none focus:outline-none focus:border-pink-500/40 font-medium placeholder:text-zinc-700 custom-scrollbar transition-all"
                />
                <button 
                  disabled={!genState.prompt.trim() || genState.isGenerating}
                  onClick={handleGenerate}
                  className="absolute bottom-3 right-3 w-12 h-12 bg-pink-600 text-white rounded-2xl shadow-xl hover:scale-105 active:scale-95 transition-all disabled:opacity-20 flex items-center justify-center"
                >
                  <i className={`fa-solid ${genState.isGenerating ? 'fa-spinner fa-spin' : 'fa-film text-lg'}`}></i>
                </button>
              </div>

              {/* 简化后的页脚按钮组，删除了模式切换 */}
              <div className="grid grid-cols-3 gap-2 h-12">
                <div className="relative">
                  {transientRef ? (
                    <div className="w-full h-full relative p-1 bg-zinc-900/80 rounded-xl border border-pink-500/30">
                      <img src={transientRef} onClick={() => setPreviewImage({url: transientRef, title: "临时参考预览"})} className="w-full h-full rounded-lg object-cover cursor-zoom-in" />
                      <button onClick={() => setTransientRef(null)} className="absolute -top-1 -right-1 w-4 h-4 bg-red-600 text-white rounded-full text-[6px] flex items-center justify-center border border-black shadow-lg"><i className="fa-solid fa-x"></i></button>
                    </div>
                  ) : (
                    <label className="w-full h-full bg-zinc-900/80 border border-dashed border-white/10 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-pink-500 transition-all group">
                      <i className="fa-solid fa-plus text-[10px] text-zinc-600 group-hover:text-pink-500 mb-1"></i>
                      <span className="text-[8px] font-black text-zinc-600 uppercase">参考图</span>
                      <input type="file" accept="image/*" onChange={(e) => {
                        const f = e.target.files?.[0];
                        if(f){ const r = new FileReader(); r.onload=()=>setTransientRef(r.result as string); r.readAsDataURL(f); }
                      }} className="hidden" />
                    </label>
                  )}
                </div>

                <button onClick={() => setShowCurrentPromptModal(true)} className="w-full h-full bg-zinc-900/80 rounded-xl border border-white/5 flex flex-col items-center justify-center transition-all hover:bg-zinc-800 group">
                  <i className="fa-solid fa-wand-magic-sparkles text-zinc-600 group-hover:text-pink-500 text-[10px] mb-1"></i>
                  <span className="text-[8px] font-black uppercase text-zinc-400">脚本查看</span>
                </button>

                <button onClick={() => setShowHistoryModal(true)} className="w-full h-full bg-zinc-900/80 rounded-xl border border-white/5 flex flex-col items-center justify-center transition-all hover:bg-zinc-800 group">
                  <i className="fa-solid fa-film text-zinc-600 group-hover:text-pink-500 text-[10px] mb-1"></i>
                  <span className="text-[8px] font-black uppercase text-zinc-400">分镜日志</span>
                </button>
              </div>
            </div>
          </footer>
        </div>
      )}

      {/* 预览和模态框逻辑保持不变 */}
      {previewImage && (
        <div 
          className="fixed inset-0 z-[300] bg-black/98 backdrop-blur-3xl flex flex-col items-center justify-center p-4 animate-in fade-in duration-300"
          onClick={() => setPreviewImage(null)}
        >
          <button 
            onClick={() => setPreviewImage(null)}
            className="absolute top-8 right-8 w-14 h-14 rounded-full bg-white/10 flex items-center justify-center text-white text-2xl border border-white/10 hover:bg-red-500/20 transition-all active:scale-90"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
          
          <div className="relative w-full max-w-lg h-[82vh] flex flex-col items-center justify-center gap-6" onClick={(e) => e.stopPropagation()}>
            <div className="relative w-full h-full aspect-[9/16] rounded-[2.5rem] overflow-hidden shadow-[0_0_120px_rgba(0,0,0,1)] border border-white/10 bg-zinc-950">
              <img src={previewImage.url} className="w-full h-full object-contain" alt="预览" />
            </div>
            <div className="w-full glass-panel p-6 rounded-[2.5rem] border border-white/5 space-y-2">
              <div className="flex justify-between items-center">
                <p className="text-[10px] font-black text-pink-500 uppercase tracking-[0.3em]">{previewImage.title || "导演视野"}</p>
                <button onClick={() => copyToClipboard(previewImage.url)} className="text-[8px] font-black text-zinc-500 uppercase hover:text-white transition-colors">复制图链</button>
              </div>
              {previewImage.prompt && (
                <p className="text-xs text-zinc-300 italic font-medium leading-relaxed">"{previewImage.prompt}"</p>
              )}
            </div>
          </div>
        </div>
      )}

      {showBaseRefModal && currentSession && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/90 backdrop-blur-2xl animate-in zoom-in duration-300" onClick={() => setShowBaseRefModal(false)}>
          <div className="w-full max-w-3xl glass-panel p-8 rounded-[3.5rem] border border-white/10 flex flex-col gap-8 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <div className="space-y-1">
                <span className="text-[10px] font-black text-pink-500 uppercase tracking-widest">Cast Deck</span>
                <h3 className="text-xl font-black italic tracking-tighter">本场创作角色组</h3>
              </div>
              <button onClick={() => setShowBaseRefModal(false)} className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center hover:bg-red-500/20 text-zinc-500 transition-all"><i className="fa-solid fa-times"></i></button>
            </div>

            <div className="flex gap-6 overflow-x-auto pb-6 custom-scrollbar px-2 snap-x">
              {currentSession.baseCharacters.map((img, i) => (
                <div key={i} className="flex-shrink-0 w-56 flex flex-col gap-4 snap-start animate-in slide-in-from-right duration-500" style={{ animationDelay: `${i * 100}ms` }}>
                  <div 
                    onClick={() => setPreviewImage({url: img, title: `角色 #${i+1} 原案`})}
                    className="aspect-[3/4] rounded-3xl overflow-hidden border-2 border-white/10 shadow-xl bg-zinc-900 cursor-zoom-in group hover:border-pink-500/30 transition-all"
                  >
                    <img src={img} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  </div>
                  <div className="px-4 py-2 bg-white/5 rounded-2xl border border-white/5 flex justify-between items-center">
                    <span className="text-[10px] font-black text-zinc-500 uppercase">Actor {i+1}</span>
                    <span className="text-[10px] font-mono text-pink-500 font-bold">{currentSession.baseWeights[i].toFixed(1)}w</span>
                  </div>
                </div>
              ))}
            </div>

            <button onClick={() => setShowBaseRefModal(false)} className="w-full py-5 bg-white text-black font-black text-xs rounded-3xl hover:bg-pink-500 hover:text-white transition-all uppercase tracking-widest">返回拍摄现场</button>
          </div>
        </div>
      )}

      {viewingHistorySession && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/95 backdrop-blur-3xl animate-in zoom-in duration-300" onClick={() => setViewingHistorySession(null)}>
          <div className="w-full max-w-4xl glass-panel p-8 rounded-[3.5rem] border border-white/10 flex flex-col gap-8 h-[85vh] shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center shrink-0">
              <div className="space-y-1">
                <span className="text-[10px] font-black text-pink-500 uppercase tracking-widest">Session Summary</span>
                <h3 className="text-xl font-black italic tracking-tighter">创作轮次: {viewingHistorySession.id}</h3>
              </div>
              <div className="flex gap-4">
                <button 
                  onClick={() => continueFromHistory(viewingHistorySession)}
                  className="px-6 py-3 bg-pink-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl hover:bg-pink-500 transition-all active:scale-95 flex items-center gap-2"
                >
                  <i className="fa-solid fa-redo"></i> 一键带入继续编辑
                </button>
                <button onClick={() => setViewingHistorySession(null)} className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center hover:bg-red-500/20 text-zinc-500 transition-all"><i className="fa-solid fa-times"></i></button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-8 pr-4">
              <div className="space-y-4">
                <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest">使用的角色原案</p>
                <div className="flex gap-4">
                  {viewingHistorySession.baseCharacters.map((img, i) => (
                    <img key={i} src={img} className="w-16 h-16 rounded-xl object-cover border border-white/10 grayscale hover:grayscale-0 transition-all" />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-6">
                {viewingHistorySession.items.map((item, i) => (
                  <div key={item.id} className="p-5 bg-zinc-950 rounded-[2.5rem] border border-white/5 flex gap-5 hover:border-pink-500/20 transition-all group">
                    <div 
                      onClick={() => setPreviewImage({url: item.imageUrl, title: `回顾: SHOT_${item.id}`, prompt: item.prompt})}
                      className="w-24 aspect-[9/16] shrink-0 rounded-2xl overflow-hidden shadow-xl border border-white/10 cursor-zoom-in active:scale-90 transition-transform"
                    >
                      <img src={item.imageUrl} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 flex flex-col justify-between py-2">
                      <div className="space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-[9px] font-black text-zinc-600 uppercase tracking-tighter">镜头 #{i+1}</span>
                          <span className="text-[8px] font-mono text-zinc-800">{new Date(item.timestamp).toLocaleTimeString()}</span>
                        </div>
                        <p className="text-[11px] text-zinc-300 font-medium leading-relaxed italic">"{item.prompt}"</p>
                      </div>
                      <button onClick={() => copyToClipboard(item.enhancedPrompt)} className="w-full py-2 bg-white/5 border border-white/5 rounded-xl text-[8px] font-black text-zinc-500 hover:text-white transition-colors uppercase tracking-widest mt-4 group-hover:bg-pink-500 group-hover:text-white">复制增强脚本</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {showCurrentPromptModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/95 backdrop-blur-xl animate-in fade-in duration-300">
          <div className="w-full max-md glass-panel p-8 rounded-[3rem] border border-white/10 flex flex-col gap-5 shadow-2xl">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-black text-pink-500 uppercase tracking-widest">AI 脚本详述</span>
              <button onClick={() => setShowCurrentPromptModal(false)} className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center hover:bg-red-500/20 text-zinc-500 transition-all"><i className="fa-solid fa-times"></i></button>
            </div>
            <div className="p-6 bg-zinc-950 rounded-[1.5rem] border border-white/5 max-h-[50vh] overflow-y-auto custom-scrollbar">
              <pre className="text-[11px] font-mono text-zinc-400 leading-relaxed whitespace-pre-wrap">{genState.enhancedPrompt || "暂无增强指令。"}</pre>
            </div>
            <button disabled={!genState.enhancedPrompt} onClick={() => copyToClipboard(genState.enhancedPrompt)} className="w-full py-4 bg-white text-black font-black text-xs rounded-2xl hover:bg-pink-500 hover:text-white transition-all disabled:opacity-20 uppercase tracking-[0.2em]">复制完整脚本</button>
          </div>
        </div>
      )}

      {showHistoryModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/95 backdrop-blur-xl animate-in fade-in duration-300">
          <div className="w-full max-w-lg glass-panel p-8 rounded-[3rem] border border-white/10 flex flex-col gap-5 h-[75vh] shadow-2xl">
            <div className="flex justify-between items-center shrink-0">
              <span className="text-[10px] font-black text-pink-500 uppercase tracking-widest">当前拍摄日志</span>
              <button onClick={() => setShowHistoryModal(false)} className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center hover:bg-red-500/20 text-zinc-500 transition-all"><i className="fa-solid fa-times"></i></button>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-5 pr-2">
              {currentSession?.items.map((item, i) => (
                <div key={item.id} className="p-5 bg-zinc-950 rounded-[2rem] border border-white/5 flex gap-5 hover:border-white/10 transition-colors">
                  <div 
                    onClick={() => setPreviewImage({url: item.imageUrl, title: `回顾: SHOT_${item.id}`, prompt: item.prompt})}
                    className="w-20 aspect-[9/16] shrink-0 rounded-xl overflow-hidden shadow-xl border border-white/10 cursor-zoom-in active:scale-90 transition-transform"
                  >
                    <img src={item.imageUrl} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 flex flex-col justify-between py-1">
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-[9px] font-black text-zinc-600 uppercase tracking-tighter">镜头 #{i+1}</span>
                        <button onClick={() => copyToClipboard(item.prompt)} className="text-[8px] text-pink-500 font-bold hover:underline">复制指令</button>
                      </div>
                      <p className="text-[10px] text-zinc-400 italic font-medium leading-relaxed">"{item.prompt}"</p>
                    </div>
                    <button onClick={() => copyToClipboard(item.enhancedPrompt)} className="w-full py-2 bg-white/5 border border-white/5 rounded-lg text-[8px] font-black text-zinc-500 hover:text-white transition-colors uppercase tracking-widest">复制增强脚本</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
