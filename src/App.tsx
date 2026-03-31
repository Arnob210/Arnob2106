/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect, useCallback, ChangeEvent, ReactNode } from 'react';
import { GoogleGenAI } from "@google/genai";
import { 
  Upload, 
  Download, 
  RotateCcw, 
  Sun, 
  Contrast, 
  Droplets, 
  Zap, 
  Image as ImageIcon,
  Loader2,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  X,
  Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Types ---

interface Filters {
  brightness: number;
  contrast: number;
  saturation: number;
  grayscale: number;
  sepia: number;
  hueRotate: number;
  blur: number;
}

const DEFAULT_FILTERS: Filters = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  grayscale: 0,
  sepia: 0,
  hueRotate: 0,
  blur: 0,
};

// --- Components ---

export default function App() {
  const [image, setImage] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [isProcessing, setIsProcessing] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<'adjust' | 'ai'>('adjust');
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize AI
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        setImage(result);
        setHistory([result]);
        setFilters(DEFAULT_FILTERS);
      };
      reader.readAsDataURL(file);
    }
  };

  const applyFiltersToCanvas = useCallback(() => {
    if (!image || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = image;
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      
      ctx.filter = `
        brightness(${filters.brightness}%)
        contrast(${filters.contrast}%)
        saturate(${filters.saturation}%)
        grayscale(${filters.grayscale}%)
        sepia(${filters.sepia}%)
        hue-rotate(${filters.hueRotate}deg)
        blur(${filters.blur}px)
      `;
      
      ctx.drawImage(img, 0, 0);
    };
  }, [image, filters]);

  useEffect(() => {
    applyFiltersToCanvas();
  }, [applyFiltersToCanvas]);

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = 'lumina-edit.png';
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
  };

  const handleAiEdit = async () => {
    if (!image || !aiPrompt) return;
    setIsProcessing(true);

    try {
      // Get the current canvas state as base64
      const currentImageBase64 = canvasRef.current?.toDataURL('image/jpeg', 0.8).split(',')[1];
      
      if (!currentImageBase64) throw new Error("Could not capture image");

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [
            {
              inlineData: {
                data: currentImageBase64,
                mimeType: 'image/jpeg',
              },
            },
            {
              text: aiPrompt,
            },
          ],
        },
      });

      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          const newImageUrl = `data:image/png;base64,${part.inlineData.data}`;
          setImage(newImageUrl);
          setHistory(prev => [...prev, newImageUrl]);
          setFilters(DEFAULT_FILTERS); // Reset filters after AI edit as they are baked in
          setAiPrompt("");
          break;
        }
      }
    } catch (error) {
      console.error("AI Edit failed:", error);
      alert("AI editing failed. Please try a different prompt.");
    } finally {
      setIsProcessing(false);
    }
  };

  const resetFilters = () => setFilters(DEFAULT_FILTERS);

  const undo = () => {
    if (history.length > 1) {
      const newHistory = [...history];
      newHistory.pop();
      const previousImage = newHistory[newHistory.length - 1];
      setImage(previousImage);
      setHistory(newHistory);
      setFilters(DEFAULT_FILTERS);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row overflow-hidden">
      {/* Sidebar Controls */}
      <aside className="w-full md:w-80 bg-[#111] border-r border-white/10 flex flex-col z-10">
        <div className="p-6 border-b border-white/10 flex items-center justify-between">
          <h1 className="text-xl font-bold tracking-tighter flex items-center gap-2">
            <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center text-black">
              <ImageIcon size={18} />
            </div>
            LUMINA
          </h1>
          {image && (
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="p-2 hover:bg-white/5 rounded-full transition-colors text-white/60 hover:text-white"
            >
              <Upload size={18} />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {!image ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center text-white/20">
                <ImageIcon size={32} />
              </div>
              <div>
                <h2 className="font-medium">No image selected</h2>
                <p className="text-sm text-white/40">Upload a photo to start editing</p>
              </div>
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="px-6 py-2.5 bg-white text-black rounded-full font-medium hover:bg-white/90 transition-all active:scale-95"
              >
                Choose Photo
              </button>
            </div>
          ) : (
            <>
              {/* Tabs */}
              <div className="flex p-1 bg-white/5 rounded-xl">
                <button 
                  onClick={() => setActiveTab('adjust')}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${activeTab === 'adjust' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white/60'}`}
                >
                  Adjust
                </button>
                <button 
                  onClick={() => setActiveTab('ai')}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${activeTab === 'ai' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white/60'}`}
                >
                  AI Edit
                </button>
              </div>

              {activeTab === 'adjust' ? (
                <div className="space-y-6">
                  <FilterSlider 
                    label="Brightness" 
                    icon={<Sun size={14} />} 
                    value={filters.brightness} 
                    min={0} max={200} 
                    onChange={(v) => setFilters(f => ({...f, brightness: v}))} 
                  />
                  <FilterSlider 
                    label="Contrast" 
                    icon={<Contrast size={14} />} 
                    value={filters.contrast} 
                    min={0} max={200} 
                    onChange={(v) => setFilters(f => ({...f, contrast: v}))} 
                  />
                  <FilterSlider 
                    label="Saturation" 
                    icon={<Droplets size={14} />} 
                    value={filters.saturation} 
                    min={0} max={200} 
                    onChange={(v) => setFilters(f => ({...f, saturation: v}))} 
                  />
                  <FilterSlider 
                    label="Grayscale" 
                    value={filters.grayscale} 
                    min={0} max={100} 
                    onChange={(v) => setFilters(f => ({...f, grayscale: v}))} 
                  />
                  <FilterSlider 
                    label="Sepia" 
                    value={filters.sepia} 
                    min={0} max={100} 
                    onChange={(v) => setFilters(f => ({...f, sepia: v}))} 
                  />
                  <FilterSlider 
                    label="Blur" 
                    value={filters.blur} 
                    min={0} max={20} 
                    onChange={(v) => setFilters(f => ({...f, blur: v}))} 
                  />
                  
                  <div className="pt-4 flex gap-2">
                    <button 
                      onClick={resetFilters}
                      className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2"
                    >
                      <RotateCcw size={14} /> Reset
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-wider text-white/40">AI Prompt</label>
                    <textarea 
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder="e.g., 'Add a sunset background', 'Make it look like an oil painting', 'Add a cute cat'"
                      className="w-full h-32 bg-white/5 border border-white/10 rounded-xl p-3 text-sm focus:outline-none focus:border-white/20 transition-colors resize-none"
                    />
                  </div>
                  <button 
                    onClick={handleAiEdit}
                    disabled={isProcessing || !aiPrompt}
                    className="w-full py-3 bg-white text-black rounded-xl font-bold hover:bg-white/90 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {isProcessing ? <Loader2 className="animate-spin" size={18} /> : <Sparkles size={18} />}
                    {isProcessing ? 'Processing...' : 'Apply AI Magic'}
                  </button>
                  <p className="text-[10px] text-white/30 text-center leading-relaxed">
                    Powered by Gemini 2.5 Flash Image. Results may vary based on prompt complexity.
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {image && (
          <div className="p-6 border-t border-white/10 flex gap-3">
            <button 
              onClick={undo}
              disabled={history.length <= 1}
              className="flex-1 py-3 bg-white/5 hover:bg-white/10 rounded-xl text-sm font-medium transition-all disabled:opacity-20 flex items-center justify-center gap-2"
            >
              Undo
            </button>
            <button 
              onClick={handleDownload}
              className="flex-1 py-3 bg-white text-black rounded-xl text-sm font-bold hover:bg-white/90 transition-all flex items-center justify-center gap-2"
            >
              <Download size={16} /> Save
            </button>
          </div>
        )}
      </aside>

      {/* Main Preview Area */}
      <main className="flex-1 bg-[#050505] relative flex items-center justify-center p-4 md:p-12">
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileUpload} 
          accept="image/*" 
          className="hidden" 
        />

        <AnimatePresence mode="wait">
          {!image ? (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-md w-full aspect-square border-2 border-dashed border-white/10 rounded-3xl flex flex-col items-center justify-center gap-6 group cursor-pointer hover:border-white/20 transition-colors"
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center text-white/20 group-hover:scale-110 group-hover:text-white/40 transition-all duration-500">
                <Upload size={32} />
              </div>
              <div className="text-center">
                <p className="text-lg font-medium">Drop your image here</p>
                <p className="text-sm text-white/40">or click to browse files</p>
              </div>
            </motion.div>
          ) : (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="relative max-w-full max-h-full shadow-2xl shadow-black/50 rounded-lg overflow-hidden"
            >
              <canvas 
                ref={canvasRef} 
                className="max-w-full max-h-[80vh] object-contain block"
              />
              
              {isProcessing && (
                <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center gap-4">
                  <div className="relative">
                    <Loader2 className="animate-spin text-white" size={48} />
                    <Sparkles className="absolute -top-2 -right-2 text-yellow-400 animate-pulse" size={24} />
                  </div>
                  <p className="text-lg font-medium tracking-wide">Gemini is reimagining your photo...</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Info */}
        {image && !isProcessing && (
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 px-4 py-2 bg-white/5 backdrop-blur-md border border-white/10 rounded-full text-[10px] uppercase tracking-[0.2em] text-white/40 font-bold">
            Live Preview Mode
          </div>
        )}
      </main>
    </div>
  );
}

function FilterSlider({ 
  label, 
  value, 
  min, 
  max, 
  onChange, 
  icon 
}: { 
  label: string; 
  value: number; 
  min: number; 
  max: number; 
  onChange: (v: number) => void;
  icon?: ReactNode;
}) {
  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center">
        <label className="text-xs font-semibold text-white/60 flex items-center gap-2">
          {icon} {label}
        </label>
        <span className="text-[10px] font-mono text-white/40">{value}</span>
      </div>
      <input 
        type="range" 
        min={min} 
        max={max} 
        value={value} 
        onChange={(e) => onChange(parseInt(e.target.value))}
        className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-white hover:accent-white/80 transition-all"
      />
    </div>
  );
}
