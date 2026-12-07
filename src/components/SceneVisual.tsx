import { useEffect, useState } from 'react';
import type { SettingKey } from '../shared/types';

export const SCENE_IMAGES: Record<SettingKey, { src: string; label: string }> = {
  manor: {
    src: '/src/assets/images/scene_manor_library_1796177162927.jpg',
    label: 'مكتبة القصر التاريخي في منتصف الليل',
  },
  train: {
    src: '/src/assets/images/scene_orient_train_1796177164566.jpg',
    label: 'عربة الصالون في القطار الليلي الفاخر',
  },
  yacht: {
    src: '/src/assets/images/scene_nile_yacht_1796177164913.jpg',
    label: 'الصالون الرئيسي على متن اليخت الليلي',
  },
  museum: {
    src: '/src/assets/images/scene_museum_gallery_1796350287135.jpg',
    label: 'قاعة المقتنيات المغلقة في المتحف ليلاً',
  },
  hotel: {
    src: '/src/assets/images/scene_desert_hotel_1796350286073.jpg',
    label: 'فندق الواحة الصحراوي المعزول ليلاً',
  },
  observatory: {
    src: '/src/assets/images/scene_mountain_observatory_1796350287505.jpg',
    label: 'المرصد الفلكي الجبلي وسط العاصفة الثلجية',
  },
};

interface SceneVisualProps {
  settingKey: SettingKey;
  title?: string;
  className?: string;
}

export function SceneVisual({ settingKey, title, className = '' }: SceneVisualProps) {
  const [failed, setFailed] = useState(false);
  const info = SCENE_IMAGES[settingKey] || SCENE_IMAGES.manor;

  useEffect(() => {
    setFailed(false);
  }, [settingKey]);

  return (
    <div className={`relative overflow-hidden bg-[#14171F] border border-[#2A303E] ${className}`}>
      {!failed ? (
        <img
          src={info.src}
          alt={title || info.label}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover scale-[1.03]"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#191D26] via-[#12151C] to-[#0C0E12] p-6 text-center">
          <svg
            viewBox="0 0 64 64"
            className="mb-3 h-12 w-12 text-[#C89B3C]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <circle cx="28" cy="28" r="16" />
            <path d="M40 40l14 14" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M22 28h12M28 22v12" opacity="0.5" />
          </svg>
          <p className="font-display text-lg text-[#F1ECE1]">{title || info.label}</p>
        </div>
      )}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C0E12]/85 via-[#0C0E12]/25 to-transparent"
        aria-hidden="true"
      />
    </div>
  );
}
