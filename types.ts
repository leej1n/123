
export interface CarouselSlide {
  id: number;
  noi_dung_vi: string;
  prompt_render: string;
}

export interface InfographicResponse {
  nguon_du_lieu?: string;
  phan_tich_sang_tao?: string;
  phan_tich_context: string;
  aspect_ratio: string;
  danh_sach_prompts: CarouselSlide[];
}

export interface GeneratedResultItem extends CarouselSlide {
  uniqueId: string;
  imageUrl?: string;
  status: 'pending' | 'generating' | 'success' | 'error';
}

export interface TemplateImage {
  id: number;
  imageUrl: string;
  styleName: string;
}

export enum AppStatus {
  IDLE = 'idle',
  GENERATING_PLAN = 'generating_plan',
  GENERATING_TEMPLATES = 'generating_templates', // New status
  SELECTING_TEMPLATE = 'selecting_template',     // New status
  RENDERING_IMAGES = 'rendering_images',
  SUCCESS = 'success',
  ERROR = 'error'
}

declare global {
  interface AIStudio {
    hasSelectedApiKey: () => Promise<boolean>;
    openSelectKey: () => Promise<void>;
  }

  interface Window {
    aistudio?: AIStudio;
  }
}
