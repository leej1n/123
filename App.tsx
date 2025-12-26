
import React, { useState, useRef, useEffect } from 'react';
import { generateInfographicPlan, renderInfographicImage, analyzeVisualStyle, generateDesignTemplates } from './services/geminiService';
import ResultCard from './components/ResultCard';
import StyleCard from './components/StyleCard';
import { AppStatus, GeneratedResultItem, TemplateImage } from './types';

const App: React.FC = () => {
  // Authentication State
  const [apiKeyVerified, setApiKeyVerified] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  // App State
  const [inputText, setInputText] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [aspectRatio, setAspectRatio] = useState<string>("1:1");
  const [slideCount, setSlideCount] = useState<string>(""); 
  
  // Add More State
  const [isAddingMore, setIsAddingMore] = useState(false);
  const [addMoreText, setAddMoreText] = useState('');
  const [addMoreFiles, setAddMoreFiles] = useState<File[]>([]);
  
  // Style State
  const [analyzedStyle, setAnalyzedStyle] = useState<string | null>(null);
  const [isAnalyzingStyle, setIsAnalyzingStyle] = useState(false);

  // Workflow State
  const [status, setStatus] = useState<AppStatus>(AppStatus.IDLE);
  const [generatedTemplates, setGeneratedTemplates] = useState<TemplateImage[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateImage | null>(null);
  
  // Result State
  const [results, setResults] = useState<GeneratedResultItem[]>([]);
  const [plannedPrompts, setPlannedPrompts] = useState<GeneratedResultItem[]>([]); // Store plan separately
  const [projectAnalysis, setProjectAnalysis] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Preview / Zoom State
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const styleInputRef = useRef<HTMLInputElement>(null);
  const addMoreFileRef = useRef<HTMLInputElement>(null);

  const LOGO_URL = "https://lh3.googleusercontent.com/d/1X6m0_2m5t0A6j3X8X-L9Z-3S8V1V1V1V";
  
  const handleImageError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    e.currentTarget.src = "https://ui-avatars.com/api/?name=Vision+Edu&background=4F46E5&color=fff&size=128&bold=true&rounded=true";
    e.currentTarget.onerror = null;
  };

  useEffect(() => {
    const checkKey = async () => {
      setCheckingAuth(true);
      try {
        if (window.aistudio && window.aistudio.hasSelectedApiKey) {
          const hasKey = await window.aistudio.hasSelectedApiKey();
          setApiKeyVerified(hasKey);
        } else {
          setApiKeyVerified(true);
        }
      } catch (e) {
        console.error("Error checking API key", e);
        setApiKeyVerified(true);
      } finally {
        setCheckingAuth(false);
      }
    };
    checkKey();
  }, []);

  const handleApiKeySelection = async () => {
    if (window.aistudio && window.aistudio.openSelectKey) {
      try {
        await window.aistudio.openSelectKey();
        setApiKeyVerified(true);
      } catch (e) {
        console.error("Failed to select key", e);
      }
    }
  };

  // Handlers
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files) as File[];
      const newUrls = newFiles.map(file => URL.createObjectURL(file));

      setSelectedFiles(prev => [...prev, ...newFiles]);
      setPreviewUrls(prev => [...prev, ...newUrls]);
      setError(null);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeFile = (index: number) => {
    const newFiles = [...selectedFiles];
    const newUrls = [...previewUrls];
    URL.revokeObjectURL(newUrls[index]);
    newFiles.splice(index, 1);
    newUrls.splice(index, 1);
    setSelectedFiles(newFiles);
    setPreviewUrls(newUrls);
  };

  const clearAllFiles = () => {
    previewUrls.forEach(url => URL.revokeObjectURL(url));
    setSelectedFiles([]);
    setPreviewUrls([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Add More Handlers
  const handleAddMoreFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setAddMoreFiles(Array.from(e.target.files) as File[]);
    }
  };

  const handleStyleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setIsAnalyzingStyle(true);
      setError(null);
      
      try {
        const dna = await analyzeVisualStyle(file);
        setAnalyzedStyle(dna);
      } catch (err: any) {
        console.error("Analysis failed", err);
        setError("Không thể phân tích Style ảnh này. Vui lòng thử ảnh khác.");
      } finally {
        setIsAnalyzingStyle(false);
        if (styleInputRef.current) styleInputRef.current.value = '';
      }
    }
  };

  const clearStyle = () => {
    setAnalyzedStyle(null);
  };

  const handleZoom = (imageUrl: string) => {
    setZoomedImage(imageUrl);
  };

  const closeZoom = () => {
    setZoomedImage(null);
  };

  // STEP 1: GENERATE PLAN & TEMPLATES
  const handleStartProcess = async () => {
    if (!inputText.trim() && selectedFiles.length === 0) {
      setError("Vui lòng nhập Nội dung Text HOẶC Tải ảnh lên để trích xuất nội dung.");
      return;
    }

    setStatus(AppStatus.GENERATING_PLAN);
    setError(null);
    setResults([]);
    setGeneratedTemplates([]);
    setSelectedTemplate(null);
    setProjectAnalysis(null);
    setIsAddingMore(false);
    setAddMoreText('');
    setAddMoreFiles([]);

    try {
      // 1. Generate Content Plan
      const count = slideCount ? parseInt(slideCount) : undefined;
      const plan = await generateInfographicPlan(inputText, selectedFiles, aspectRatio, count, analyzedStyle || undefined);
      
      const contextTopic = plan.phan_tich_context || "Educational Content";
      setProjectAnalysis(plan.phan_tich_sang_tao || contextTopic);

      // Store Planned Prompts
      const initialItems: GeneratedResultItem[] = plan.danh_sach_prompts.map((p: any) => ({
        ...p,
        uniqueId: `${Date.now()}-${p.id}`,
        status: 'pending'
      }));
      setPlannedPrompts(initialItems);

      // 2. Generate Templates using CONTEXT from Plan
      setStatus(AppStatus.GENERATING_TEMPLATES);
      const styleDesc = analyzedStyle || "Professional, Aesthetic, Educational";
      
      // PASS CONTEXT TOPIC HERE
      const templates = await generateDesignTemplates(contextTopic, styleDesc, aspectRatio);
      
      setGeneratedTemplates(templates);
      setStatus(AppStatus.SELECTING_TEMPLATE);

    } catch (err: any) {
      console.error(err);
      setError(err.message || "Đã có lỗi xảy ra. Vui lòng thử lại.");
      setStatus(AppStatus.ERROR);
    }
  };

  // STEP 2: SELECT TEMPLATE & RENDER FINAL
  const handleSelectTemplateAndRender = async (template: TemplateImage) => {
      setSelectedTemplate(template);
      setResults(plannedPrompts); // Initialize results UI with placeholders
      setStatus(AppStatus.RENDERING_IMAGES);

      const currentItems = [...plannedPrompts];
      const batchSize = 2;

      for (let i = 0; i < currentItems.length; i += batchSize) {
        const batch = currentItems.slice(i, i + batchSize);
        
        batch.forEach((_, idx) => {
             if (currentItems[i + idx]) {
                currentItems[i + idx] = { ...currentItems[i + idx], status: 'generating' };
             }
        });
        setResults([...currentItems]);

        await Promise.all(batch.map(async (item, batchIdx) => {
            const index = i + batchIdx;
            if (!currentItems[index]) return;

            try {
                // Pass the template URL (base64) to the render function
                const imageUrl = await renderInfographicImage(
                    currentItems[index].prompt_render, 
                    aspectRatio, 
                    template.imageUrl
                );
                currentItems[index] = { ...currentItems[index], imageUrl, status: 'success' };
            } catch (e: any) {
                console.error(`Failed to render slide ${currentItems[index].id}`, e);
                if (e.message?.includes("Requested entity was not found")) {
                    setApiKeyVerified(false);
                    setError("Vui lòng chọn lại API Key hợp lệ.");
                }
                currentItems[index] = { ...currentItems[index], status: 'error' };
            }
        }));

        setResults([...currentItems]);
      }
      setStatus(AppStatus.SUCCESS);
  };

  const handleRegenerateItem = async (uniqueId: string) => {
    setResults(prevResults => prevResults.map(item => 
      item.uniqueId === uniqueId ? { ...item, status: 'generating' } : item
    ));

    const itemToRegenerate = results.find(r => r.uniqueId === uniqueId);
    if (!itemToRegenerate) return;

    try {
        // Use the selected template if available
        const imageUrl = await renderInfographicImage(
            itemToRegenerate.prompt_render, 
            aspectRatio,
            selectedTemplate?.imageUrl // Ensure consistency when regenerating
        );
        setResults(prevResults => prevResults.map(item => 
          item.uniqueId === uniqueId ? { ...item, imageUrl, status: 'success' } : item
        ));
    } catch (e: any) {
        setResults(prevResults => prevResults.map(item => 
            item.uniqueId === uniqueId ? { ...item, status: 'error' } : item
        ));
    }
  };

  // STEP 3: ADD MORE SLIDES
  const handleAddMoreSubmit = async () => {
    if (!addMoreText.trim() && addMoreFiles.length === 0) {
      alert("Vui lòng nhập nội dung hoặc chọn ảnh.");
      return;
    }
    if (!selectedTemplate) return;

    const currentCount = results.length;
    // Set status to rendering to block other actions, or keep success but show loading items
    // Using a separate loading indicator for "Adding" might be better, but reusing status works
    
    try {
       // 1. Plan only for the new content
       const plan = await generateInfographicPlan(addMoreText, addMoreFiles, aspectRatio, undefined, analyzedStyle || undefined);
       
       // 2. Append items
       const newItems: GeneratedResultItem[] = plan.danh_sach_prompts.map((p, idx) => ({
         ...p,
         id: currentCount + idx + 1, // Continuos numbering
         uniqueId: `${Date.now()}-${p.id}`,
         status: 'pending'
       }));

       // Add to UI immediately
       const updatedResults = [...results, ...newItems];
       setResults(updatedResults);
       
       // Clear Inputs
       setAddMoreText('');
       setAddMoreFiles([]);
       if (addMoreFileRef.current) addMoreFileRef.current.value = '';
       setIsAddingMore(false);

       // 3. Render new items
       // Only iterate over the new items
       const startIndex = currentCount;
       
       // Update status of new items to generating
       const processingResults = [...updatedResults];
       for(let i = startIndex; i < processingResults.length; i++) {
         processingResults[i] = { ...processingResults[i], status: 'generating' };
       }
       setResults(processingResults);

       // Render sequentially or parallel (use parallel for speed)
       await Promise.all(newItems.map(async (item, idx) => {
         const globalIndex = startIndex + idx;
         try {
             const imageUrl = await renderInfographicImage(
                 item.prompt_render, 
                 aspectRatio, 
                 selectedTemplate.imageUrl
             );
             setResults(prev => {
                const copy = [...prev];
                copy[globalIndex] = { ...copy[globalIndex], imageUrl, status: 'success' };
                return copy;
             });
         } catch (e) {
             setResults(prev => {
                const copy = [...prev];
                copy[globalIndex] = { ...copy[globalIndex], status: 'error' };
                return copy;
             });
         }
       }));

    } catch (err: any) {
       console.error(err);
       alert("Lỗi khi thêm slide: " + err.message);
    }
  };

  const Ratios = [
    { id: "1:1", label: "Vuông (Instagram)", icon: "M4 4h16v16H4z" },
    { id: "16:9", label: "Ngang (Slide/Web)", icon: "M2 5h20v14H2z" },
    { id: "9:16", label: "Dọc (Tiktok/Story)", icon: "M5 2h14v20H5z" },
  ];

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!apiKeyVerified) {
    return (
       // Reuse existing Auth UI
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 font-inter">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center space-y-8 animate-fade-in-up">
           <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center mx-auto shadow-lg transform hover:scale-105 transition-transform overflow-hidden border border-gray-100">
             <img src={LOGO_URL} alt="Logo" className="w-full h-full object-contain" onError={handleImageError} />
           </div>
           <div>
             <h2 className="text-2xl font-bold text-gray-900">VAI APP INFOGRAPHIC</h2>
             <button onClick={handleApiKeySelection} className="mt-4 w-full py-3 px-6 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-bold shadow-lg">
               Chọn API Key để bắt đầu
             </button>
           </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20 font-inter">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10 backdrop-blur-md bg-white/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
            <div className="flex items-center space-x-3 cursor-pointer" onClick={() => window.location.reload()}>
            <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center shadow-md border border-gray-100 overflow-hidden">
              <img src={LOGO_URL} alt="Logo" className="w-full h-full object-contain" onError={handleImageError} />
            </div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight uppercase">
              VAI <span className="text-indigo-600">APP</span>
            </h1>
          </div>
          <div className="flex items-center space-x-4 text-sm font-medium text-gray-500">
             <div className="hidden sm:flex items-center space-x-2">
                <div className={`w-2 h-2 rounded-full ${status === AppStatus.SELECTING_TEMPLATE || status === AppStatus.GENERATING_TEMPLATES ? 'bg-indigo-500 animate-pulse' : 'bg-gray-300'}`}></div>
                <span className={status === AppStatus.SELECTING_TEMPLATE ? 'text-indigo-600 font-bold' : ''}>Tạo Phôi</span>
                <span className="text-gray-300">→</span>
                <div className={`w-2 h-2 rounded-full ${status === AppStatus.RENDERING_IMAGES || status === AppStatus.SUCCESS ? 'bg-indigo-500' : 'bg-gray-300'}`}></div>
                <span className={status === AppStatus.RENDERING_IMAGES || status === AppStatus.SUCCESS ? 'text-indigo-600 font-bold' : ''}>Hoàn Thiện</span>
             </div>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 mt-10">
        
        {/* Intro */}
        {status === AppStatus.IDLE && (
            <div className="text-center mb-12">
            <h2 className="text-4xl font-extrabold text-slate-900 tracking-tight mb-4">
                VAI <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 to-pink-500">INFOGRAPHIC</span>
            </h2>
            <p className="max-w-2xl mx-auto text-lg text-slate-600 leading-relaxed">
                Tạo phôi thiết kế chuyên nghiệp & Tự động chèn nội dung thông minh.
            </p>
            </div>
        )}

        {/* INPUT CARD - Hide when selecting template or rendering to reduce clutter */}
        {status !== AppStatus.SELECTING_TEMPLATE && status !== AppStatus.RENDERING_IMAGES && status !== AppStatus.SUCCESS && (
        <div className="bg-white rounded-3xl shadow-2xl shadow-blue-100 border border-blue-50 overflow-hidden relative">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500"></div>
          
          <div className="p-6 sm:p-10 space-y-8">
            {/* Style Selection */}
            <div>
               <label className="block text-sm font-bold text-slate-700 mb-2">0. Chọn Phong Cách (Style)</label>
               {analyzedStyle ? (
                 <StyleCard styleDNA={analyzedStyle} onClear={clearStyle} />
               ) : (
                 <div className="border border-amber-200 bg-amber-50 rounded-xl p-4 flex items-center justify-between gap-4">
                    <span className="text-sm text-amber-800 font-medium">Bạn có thể tải ảnh mẫu để AI học theo style.</span>
                    <label className="cursor-pointer bg-white border border-amber-300 text-amber-700 px-4 py-2 rounded-lg text-sm font-bold hover:bg-amber-100 transition-colors flex items-center gap-2 whitespace-nowrap">
                       {isAnalyzingStyle ? 'Đang học...' : 'Tải ảnh Style'}
                       <input type="file" accept="image/*" className="hidden" ref={styleInputRef} onChange={handleStyleUpload} disabled={isAnalyzingStyle} />
                    </label>
                 </div>
               )}
            </div>
            
            {/* Content Input */}
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">1. Nhập Nội Dung / Upload Ảnh</label>
              <textarea
                rows={4}
                className="w-full px-5 py-4 rounded-xl border-2 border-slate-100 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-0 transition-all text-sm font-mono"
                placeholder="Nhập nội dung..."
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
              />
              <div className="mt-3">
                 <label className="cursor-pointer inline-flex items-center px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors text-sm font-medium">
                    <span>📷 Thêm ảnh minh họa ({selectedFiles.length})</span>
                    <input type="file" accept="image/*" multiple ref={fileInputRef} onChange={handleFileChange} className="hidden" />
                 </label>
                 {selectedFiles.length > 0 && (
                     <button onClick={clearAllFiles} className="ml-3 text-sm text-red-500 hover:underline">Xóa hết</button>
                 )}
              </div>
            </div>

            {/* Config */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-3">2. Định dạng</label>
                <div className="grid grid-cols-3 gap-2">
                  {Ratios.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => setAspectRatio(r.id)}
                      className={`p-2 rounded-lg border text-xs font-bold ${aspectRatio === r.id ? 'bg-indigo-50 border-indigo-500 text-indigo-700' : 'bg-white'}`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-3">3. Số lượng Slide</label>
                <input type="number" min="1" max="20" placeholder="Tự động" value={slideCount} onChange={(e) => setSlideCount(e.target.value)} className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm" />
              </div>
            </div>
            
            <div className="flex justify-end pt-4">
               <button
                onClick={handleStartProcess}
                disabled={status !== AppStatus.IDLE && status !== AppStatus.ERROR}
                className="w-full md:w-auto px-10 py-4 bg-gradient-to-r from-slate-900 to-slate-800 text-white rounded-xl font-bold text-lg shadow-xl hover:-translate-y-1 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
              >
                {status === AppStatus.GENERATING_PLAN || status === AppStatus.GENERATING_TEMPLATES ? (
                   <>
                     <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                     Đang tạo phôi (Templates)...
                   </>
                ) : (
                  "TẠO PHÔI THIẾT KẾ"
                )}
              </button>
            </div>
          </div>
        </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mt-6 p-4 bg-red-50 text-red-700 rounded-xl text-sm border border-red-100 flex items-center animate-fade-in">
             <span className="mr-2">⚠️</span> {error}
          </div>
        )}

        {/* STEP 2: TEMPLATE SELECTION AREA */}
        {status === AppStatus.SELECTING_TEMPLATE && generatedTemplates.length > 0 && (
           <div className="space-y-8 animate-fade-in-up">
              <div className="text-center">
                 <h3 className="text-2xl font-extrabold text-slate-900">Chọn Phôi Bạn Ưng Ý Nhất</h3>
                 <p className="text-slate-600 mt-2">AI đã tạo ra 3 phương án dựa trên chủ đề <b>"{projectAnalysis?.slice(0, 50)}..."</b>. <br/>Hãy chọn 1 phôi để AI in nội dung lên đó.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                 {generatedTemplates.map((template) => (
                    <div key={template.id} className="group relative bg-white rounded-2xl shadow-lg hover:shadow-2xl transition-all duration-300 border-2 border-transparent hover:border-indigo-500 overflow-hidden cursor-pointer" onClick={() => handleSelectTemplateAndRender(template)}>
                       <div className="aspect-[3/4] md:aspect-[2/3] w-full bg-gray-100 relative">
                          <img src={template.imageUrl} alt={template.styleName} className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors"></div>
                          
                          {/* DOWNLOAD BUTTON for Template */}
                          <a 
                            href={template.imageUrl}
                            download={`hoangai-template-${template.id}.png`}
                            onClick={(e) => e.stopPropagation()}
                            className="absolute top-3 right-3 bg-white/90 hover:bg-white text-slate-700 hover:text-indigo-600 p-2 rounded-full shadow-lg z-20 opacity-0 group-hover:opacity-100 transition-all transform hover:scale-110"
                            title="Tải ảnh phôi này"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                          </a>

                          {/* Hover Button */}
                          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                             <button className="bg-indigo-600 text-white px-6 py-3 rounded-full font-bold shadow-xl transform scale-90 group-hover:scale-100 transition-transform">
                                Chọn Phôi Này
                             </button>
                          </div>
                       </div>
                       <div className="p-4 text-center bg-white">
                          <h4 className="font-bold text-gray-800">{template.styleName}</h4>
                       </div>
                    </div>
                 ))}
              </div>
              
              <div className="flex justify-center mt-4">
                 <button onClick={handleStartProcess} className="text-slate-500 hover:text-slate-700 font-medium underline">
                    Không ưng? Tạo lại phôi khác
                 </button>
              </div>
           </div>
        )}

        {/* STEP 3: FINAL RESULTS */}
        {(status === AppStatus.RENDERING_IMAGES || status === AppStatus.SUCCESS) && selectedTemplate && (
          <div className="space-y-6 pb-20 mt-8 animate-fade-in">
             <div className="flex items-center justify-between border-b pb-4 mb-6">
                <h3 className="text-xl font-bold text-slate-800 pl-2 border-l-4 border-indigo-500">Kết quả Slide</h3>
                <div className="flex items-center gap-3">
                   <span className="text-xs text-gray-500 font-medium">Phôi đang dùng:</span>
                   <div className="relative group">
                       <img 
                          src={selectedTemplate.imageUrl} 
                          alt="Template" 
                          className="w-12 h-12 rounded-lg border border-gray-200 object-cover shadow-sm cursor-zoom-in hover:ring-2 hover:ring-indigo-200 transition-all" 
                          onClick={() => handleZoom(selectedTemplate.imageUrl)}
                          title="Xem phôi gốc"
                       />
                       <a 
                          href={selectedTemplate.imageUrl}
                          download="hoangai-selected-template.png"
                          className="absolute -bottom-2 -right-2 bg-white text-gray-700 hover:text-indigo-600 p-1.5 rounded-full shadow-md border border-gray-100 transition-transform hover:scale-110"
                          title="Tải phôi gốc"
                       >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                       </a>
                   </div>
                </div>
             </div>

            <div className={`grid gap-6 ${aspectRatio === '16:9' ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
              {results.map((result) => (
                 <ResultCard 
                    key={result.uniqueId} 
                    item={result} 
                    onRegenerate={() => handleRegenerateItem(result.uniqueId)}
                    onZoom={handleZoom}
                 />
              ))}
            </div>

            {/* ADD MORE SECTION */}
            <div className="mt-8 border-t pt-8">
              {!isAddingMore ? (
                 <button 
                  onClick={() => setIsAddingMore(true)}
                  className="w-full py-4 border-2 border-dashed border-indigo-300 rounded-2xl bg-indigo-50 text-indigo-700 font-bold hover:bg-indigo-100 hover:border-indigo-400 transition-all flex items-center justify-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                  Thêm Slide Mới (Giữ nguyên Phôi & Style cũ)
                </button>
              ) : (
                <div className="bg-white rounded-2xl shadow-lg border border-indigo-100 p-6 animate-fade-in-up">
                  <div className="flex justify-between items-center mb-4">
                    <h4 className="font-bold text-lg text-indigo-900">Thêm nội dung mới</h4>
                    <button onClick={() => setIsAddingMore(false)} className="text-gray-400 hover:text-gray-600">
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                  </div>
                  
                  <div className="space-y-4">
                    <textarea
                      rows={3}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-indigo-500 focus:ring-0 text-sm"
                      placeholder="Nhập nội dung cần thêm..."
                      value={addMoreText}
                      onChange={(e) => setAddMoreText(e.target.value)}
                    />
                    
                    <div className="flex items-center gap-4">
                       <label className="cursor-pointer inline-flex items-center px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 text-sm font-medium">
                          <span>+ Upload Ảnh ({addMoreFiles.length})</span>
                          <input type="file" accept="image/*" multiple ref={addMoreFileRef} onChange={handleAddMoreFileChange} className="hidden" />
                       </label>
                       
                       <button 
                         onClick={handleAddMoreSubmit}
                         className="ml-auto px-6 py-2 bg-indigo-600 text-white rounded-lg font-bold shadow-md hover:bg-indigo-700 transition-colors text-sm"
                       >
                         Tạo thêm ngay
                       </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            <div className="flex justify-center mt-12 pt-8 border-t">
                <button onClick={() => { setStatus(AppStatus.IDLE); setResults([]); setGeneratedTemplates([]); setPlannedPrompts([]); setIsAddingMore(false); }} className="px-6 py-3 bg-gray-200 hover:bg-gray-300 rounded-xl font-bold text-gray-700 transition-colors">
                    Làm bộ mới (Reset toàn bộ)
                </button>
            </div>
          </div>
        )}

        {/* Zoom Modal */}
        {zoomedImage && (
          <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in" onClick={closeZoom}>
            <div className="relative max-w-7xl w-full max-h-screen flex items-center justify-center">
              <button onClick={closeZoom} className="absolute -top-12 right-0 text-white hover:text-gray-300 z-50 p-2">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
              <img src={zoomedImage} alt="Zoomed" className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl" onClick={(e) => e.stopPropagation()} />
            </div>
          </div>
        )}

      </main>
    </div>
  );
};

export default App;
