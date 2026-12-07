import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

// Stock photos live in public/photos. Each one gets the crimson treatment from
// index.css (.photo), so different shoots read as one set. `mobileSrc` is a
// smaller crop served below 768px, so phones download only what they show.

const useImageLoaded = (src) => {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const img = new Image();
    img.onload = () => setLoaded(true);
    img.src = src;
  }, [src]);
  return loaded;
};

const photoStyle = (src, mobileSrc, position, mobilePosition) => ({
  '--photo': `url(${src})`,
  '--photo-m': `url(${mobileSrc || src})`,
  '--photo-pos': position,
  '--photo-pos-m': mobilePosition || position
});

// Full-bleed backdrop for a hero; put it first inside a relative, overflow-hidden box.
export const PhotoBackdrop = ({ src, mobileSrc, position = 'center', mobilePosition, className }) => (
  <div aria-hidden="true" className={cn('photo', className)} style={photoStyle(src, mobileSrc, position, mobilePosition)} />
);

// A framed photo that only appears once its file has loaded, so a missing
// photo never leaves an empty box on the page.
export const PhotoCard = ({ src, position = 'center', className, children }) => {
  const loaded = useImageLoaded(src);
  if (!loaded) return null;
  return (
    <div className={cn('relative overflow-hidden rounded-3xl border border-white/10', className)}>
      <div aria-hidden="true" className="photo photo-card" style={photoStyle(src, src, position)} />
      <div aria-hidden="true" className="photo-tint" />
      {children && <div className="relative h-full">{children}</div>}
    </div>
  );
};
