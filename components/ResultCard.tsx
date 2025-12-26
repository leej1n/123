import React from 'react';
import { GeneratedResultItem } from '../types';

interface ResultCardProps {
  item: GeneratedResultItem;
  onRegenerate: () => void;
  onZoom: (imageUrl: string) => void;
}

const ResultCard: React.FC<ResultCardProps> = ({ item, onRegenerate, onZoom }) => {
  return (
    <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-100 mt-6 animate-fade-in-up ring-1 ring-gray-900/5 transition-all hover:ring-indigo-500/20">
      {/* Header Bar */}
      <div className="bg-slate-50 border-b border-gray-100 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 text-white w-8 h-8 rounded-lg flex items-center justify-center font-bold shadow-md">
            {item.id}
          </div>
          <h3 className="text-gray-900 font-bold text-lg truncate max-w-[200px] sm:max-w-md">
            Phần #{item.id}
          </h3>
        </div>
        <div className="flex items-center gap-2">
            <span className={`text-xs px-3 py-1 rounded-full font-medium border uppercase tracking-wider ${
                item.status === 'success' ? 'bg-green-50 text-green-700 border-green-200' :
                item.status === 'error' ? 'bg-red-50 text-red-700 border-red-200' :
                'bg-blue-50 text-blue-700 border-blue-200 animate-pulse'
            }`}>
              {item.status === 'success' ? 'Hoàn thành' : 
               item.status === 'error' ? 'Lỗi' : 
               item.status === 'generating' ? 'Đang vẽ...' : 'Chờ xử lý'}
            </span>
        </div>
      </div>

      <div className="p-0 grid grid-cols-1 md:grid-cols-2">
        
        {/* Left Column: Text Content (Content Optimization) */}
        <div className="p-6 space-y-4 border-b md:border-b-0 md:border-r border-gray-100 bg-white flex flex-col justify-between">
          <div>
            <label className="text-xs font-bold text-green-600 uppercase tracking-wide flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              Nội dung chi tiết (VN)
            </label>
            <p className="mt-2 text-gray-800 text-sm leading-relaxed font-medium bg-green-50/50 p-3 rounded-lg border border-green-100 whitespace-pre-wrap">
              {item.noi_dung_vi}
            </p>
          </div>
          
          <div className="pt-4 border-t border-gray-50">
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wide">Prompt (Câu lệnh vẽ)</label>
            <div className="mt-2 bg-gray-50 p-3 rounded-lg text-[10px] font-mono text-gray-500 border border-gray-100 h-24 overflow-y-auto">
              {item.prompt_render}
            </div>
          </div>
        </div>

        {/* Right Column: Image */}
        <div className="p-6 bg-gray-50 flex items-center justify-center min-h-[300px]">
          <div className="relative w-full h-full flex items-center justify-center rounded-xl overflow-hidden bg-white shadow-sm border border-gray-200 group">
            {item.imageUrl ? (
              <>
                <img src={item.imageUrl} alt={`Slide ${item.id}`} className="w-full h-full object-contain" />
                
                {/* Image Overlay Controls */}
                <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-end justify-between p-3">
                   {/* Top Actions: Zoom & Regenerate */}
                   <div className="flex gap-2">
                      <button 
                         onClick={() => onZoom(item.imageUrl!)}
                         className="bg-white text-gray-700 p-2 rounded-lg shadow-lg hover:bg-indigo-50 hover:text-indigo-600 transition-all"
                         title="Phóng to ảnh"
                      >
                         <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
                         </svg>
                      </button>
                      <button 
                         onClick={onRegenerate}
                         disabled={item.status === 'generating'}
                         className="bg-white text-gray-700 p-2 rounded-lg shadow-lg hover:bg-indigo-50 hover:text-indigo-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                         title="Vẽ lại ảnh này"
                      >
                         <svg xmlns="http://www.w3.org/2000/svg" className={`h-5 w-5 ${item.status === 'generating' ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                         </svg>
                      </button>
                   </div>

                   {/* Bottom Action: Download */}
                   <a 
                    href={item.imageUrl} 
                    download={`hoangai-slide-${item.id}.png`}
                    className="bg-white text-gray-900 px-4 py-2 rounded-lg shadow-lg text-xs font-bold hover:bg-indigo-600 hover:text-white transition-all flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                    Tải về
                  </a>
                </div>
              </>
            ) : (
              <div className="text-center p-8 w-full h-full flex flex-col items-center justify-center">
                {item.status === 'generating' ? (
                   <div className="flex flex-col items-center">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600 mb-4"></div>
                    <p className="text-xs font-bold text-indigo-600 uppercase tracking-widest">Đang vẽ hình 2D...</p>
                    <p className="text-[10px] text-gray-400 mt-1">Sơ đồ phẳng & Thông tin</p>
                   </div>
                ) : item.status === 'error' ? (
                    <div className="text-red-400 flex flex-col items-center">
                        <svg className="w-8 h-8 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        <p className="text-xs font-bold mb-2">Thất bại</p>
                        <button 
                           onClick={onRegenerate}
                           className="text-xs bg-red-50 text-red-600 px-3 py-1 rounded-full border border-red-200 hover:bg-red-100 transition-colors"
                        >
                          Thử lại
                        </button>
                    </div>
                ) : (
                    <p className="text-gray-400 text-xs uppercase tracking-widest">Đang chờ...</p>
                )}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

export default ResultCard;