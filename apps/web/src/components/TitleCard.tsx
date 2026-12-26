import { Link } from 'react-router-dom';
import type { TitleCardDto } from '@condortv/shared';
import { Film, Star, Tv } from 'lucide-react';
import { resolveMediaImageUrl } from '../api/endpoints';

interface TitleCardProps {
  item: TitleCardDto;
}

export function TitleCard({ item }: TitleCardProps) {
  const posterSrc = resolveMediaImageUrl(item.posterUrl);

  return (
    <Link
      to={`/title/${item.id}`}
      className="group block shrink-0 w-36 sm:w-44 focus:outline-none"
    >
      <div className="relative aspect-[2/3] rounded-2xl overflow-hidden bg-brand-negro-card border border-brand-azul/50 group-hover:border-brand-arena/80 transition-all duration-300 shadow-lg group-hover:shadow-2xl group-hover:-translate-y-1">
        {posterSrc ? (
          <img
            src={posterSrc}
            alt={item.title}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-brand-negro-surface">
            {item.type === 'MOVIE' ? (
              <Film className="w-8 h-8 text-brand-arena/70 mb-2" />
            ) : (
              <Tv className="w-8 h-8 text-brand-arena/70 mb-2" />
            )}
            <span className="text-xs font-medium text-brand-gris-light line-clamp-3">
              {item.title}
            </span>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-brand-negro/90 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        {item.tmdbRating !== null && item.tmdbRating > 0 && (
          <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded-md bg-brand-negro/85 border border-brand-arena/40 backdrop-blur-sm flex items-center gap-1 text-[11px] font-mono text-brand-arena-light">
            <Star className="w-3 h-3 fill-brand-arena text-brand-arena" />
            {item.tmdbRating.toFixed(1)}
          </div>
        )}

        <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-brand-negro/80 border border-brand-azul/60 text-[10px] font-mono text-brand-blanco">
          {item.type === 'MOVIE' ? 'PELI' : 'SERIE'}
        </div>
      </div>

      <div className="mt-2 px-0.5 space-y-0.5">
        <h3 className="text-sm font-medium text-brand-blanco group-hover:text-brand-arena transition truncate">
          {item.title}
        </h3>
        <p className="text-xs font-mono text-brand-gris-light">
          {item.releaseYear ?? '—'}
          {item.genres[0] ? ` · ${item.genres[0]}` : ''}
        </p>
      </div>
    </Link>
  );
}
