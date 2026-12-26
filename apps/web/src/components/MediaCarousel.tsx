import { useRef } from 'react';
import type { TitleCardDto } from '@condortv/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { TitleCard } from './TitleCard';

interface MediaCarouselProps {
  title: string;
  items: TitleCardDto[];
}

export function MediaCarousel({ title, items }: MediaCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  if (items.length === 0) return null;

  const scrollByAmount = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(320, el.clientWidth * 0.75), behavior: 'smooth' });
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-[var(--font-display)] text-lg sm:text-xl font-bold text-brand-blanco flex items-center gap-2.5">
          <span className="w-1.5 h-5 rounded-full bg-brand-arena inline-block" />
          {title}
        </h2>

        <div className="hidden sm:flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scrollByAmount(-1)}
            className="p-1.5 rounded-lg bg-brand-negro-card border border-brand-azul/50 hover:border-brand-arena/60 text-brand-gris-light hover:text-brand-blanco cursor-pointer transition"
            aria-label="Desplazar izquierda"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByAmount(1)}
            className="p-1.5 rounded-lg bg-brand-negro-card border border-brand-azul/50 hover:border-brand-arena/60 text-brand-gris-light hover:text-brand-blanco cursor-pointer transition"
            aria-label="Desplazar derecha"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="flex gap-4 overflow-x-auto pb-3 scroll-smooth [scrollbar-width:thin]"
      >
        {items.map((item) => (
          <TitleCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}
