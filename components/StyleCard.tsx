import React from 'react';

interface StyleCardProps {
  styleDNA: string;
  onClear: () => void;
}

const StyleCard: React.FC<StyleCardProps> = ({ styleDNA, onClear }) => {
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4 relative animate-fade-in">
      <button 
        onClick={onClear}
        className="absolute top-2 right-2 text-amber-400 hover:text-amber-600"
        title="Xóa Style đã học"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
        </svg>
      </button>
      <div className="flex items-start space-x-3">
        <div className="flex-shrink-0">
          <span className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-amber-100">
            <svg className="h-5 w-5 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
            </svg>
          </span>
        </div>
        <div>
          <h3 className="text-sm font-medium text-amber-800">Đã phân tích Style mẫu</h3>
          <p className="mt-1 text-xs text-amber-700 line-clamp-3 italic">
            "{styleDNA}"
          </p>
        </div>
      </div>
    </div>
  );
};

export default StyleCard;