
import React from 'react';

interface ImageUploaderProps {
  images: string[];
  setImages: (images: string[]) => void;
  weights: number[];
  setWeights: (weights: number[]) => void;
  onImageClick?: (url: string) => void;
}

const ImageUploader: React.FC<ImageUploaderProps> = ({ images, setImages, weights, setWeights, onImageClick }) => {
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []) as File[];
    if (images.length + files.length > 3) {
      alert("最多只能配置 3 位登场角色。");
      return;
    }

    const newImages = [...images];
    const newWeights = [...weights];
    let loadedCount = 0;

    files.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          newImages.push(reader.result);
          newWeights.push(1.0); 
        }
        loadedCount++;
        if (loadedCount === files.length) {
          setImages(newImages.slice(0, 3));
          setWeights(newWeights.slice(0, 3));
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index));
    setWeights(weights.filter((_, i) => i !== index));
  };

  const updateWeight = (index: number, val: number) => {
    const next = [...weights];
    next[index] = val;
    setWeights(next);
  };

  return (
    <div className="w-full">
      {images.length === 0 ? (
        <label className="relative w-full min-h-[180px] flex flex-col items-center justify-center gap-4 border-2 border-dashed border-pink-500/30 rounded-[2rem] bg-white/5 hover:bg-pink-500/5 transition-all active:scale-[0.98] group overflow-hidden">
           <div className="absolute inset-0 bg-gradient-to-br from-pink-500/5 to-transparent pointer-events-none"></div>
           
           <div className="w-16 h-16 rounded-full bg-pink-500/10 flex items-center justify-center text-pink-500 border border-pink-500/20 group-hover:scale-110 transition-transform">
              <i className="fa-solid fa-users-viewfinder text-2xl"></i>
           </div>
           
           <div className="text-center z-10 px-4">
              <span className="block text-base font-bold text-white mb-1">配置登场角色</span>
              <p className="text-[10px] text-zinc-500 font-medium uppercase tracking-widest leading-relaxed">
                上传 1-3 张原案 • 每张图定义一位独立角色<br/>
                锁定各角色的视觉特征与灵魂
              </p>
           </div>
           
           <input type="file" accept="image/*" multiple onChange={handleFileChange} className="hidden" />
        </label>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar -mx-2 px-2 snap-x">
          {images.map((img, idx) => (
            <div key={idx} className="flex-shrink-0 w-[140px] flex flex-col gap-3 snap-start animate-in zoom-in duration-300">
              <div 
                className="relative aspect-[3/4] rounded-2xl overflow-hidden border-2 border-white/10 shadow-xl bg-zinc-900 cursor-zoom-in active:scale-95 transition-transform"
                onClick={() => onImageClick?.(img)}
              >
                <img src={img} className="w-full h-full object-cover" alt={`角色-${idx}`} />
                <button 
                  onClick={(e) => { e.stopPropagation(); removeImage(idx); }}
                  className="absolute top-1.5 right-1.5 w-7 h-7 bg-red-500 rounded-lg flex items-center justify-center shadow-lg active:scale-75 transition-transform"
                >
                  <i className="fa-solid fa-xmark text-white text-xs"></i>
                </button>
                <div className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-[8px] font-black text-white border border-white/10 uppercase">
                  Character #{idx + 1}
                </div>
              </div>
              
              <div className="bg-white/5 p-2 rounded-xl space-y-2 border border-white/5">
                <div className="flex justify-between items-center px-0.5">
                  <span className="text-[8px] font-black text-zinc-500 uppercase">出场权重</span>
                  <span className="text-[9px] font-mono font-black text-pink-500">{(weights[idx] || 1.0).toFixed(1)}</span>
                </div>
                <input 
                  type="range" min="0.1" max="1.0" step="0.1" 
                  value={weights[idx] || 1.0} 
                  onChange={(e) => updateWeight(idx, parseFloat(e.target.value))}
                  className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-pink-500"
                />
              </div>
            </div>
          ))}
          
          {images.length < 3 && (
            <label className="flex-shrink-0 w-[100px] aspect-[3/4] flex flex-col items-center justify-center gap-2 border-2 border-dashed border-white/10 rounded-2xl cursor-pointer bg-white/5 active:bg-white/10 transition-colors snap-start group">
              <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-zinc-600 group-hover:text-pink-500">
                <i className="fa-solid fa-plus"></i>
              </div>
              <span className="text-[8px] font-black text-zinc-600 uppercase">添加角色</span>
              <input type="file" accept="image/*" multiple onChange={handleFileChange} className="hidden" />
            </label>
          )}
        </div>
      )}
    </div>
  );
};

export default ImageUploader;
