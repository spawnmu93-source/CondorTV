import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Star, Trash2 } from 'lucide-react';
import { ApiError } from '../api/client';
import { ratingsApi } from '../api/endpoints';
import { useAuthStore } from '../stores/authStore';
import { ProfileAvatar } from './ProfileAvatar';

interface RatingsSectionProps {
  titleId: string;
}

export function RatingsSection({ titleId }: RatingsSectionProps) {
  const queryClient = useQueryClient();
  const activeProfile = useAuthStore((s) => s.activeProfile);

  const ratingsQuery = useQuery({
    queryKey: ['titles', titleId, 'ratings', activeProfile?.id],
    queryFn: () => ratingsApi.list(titleId),
    enabled: Boolean(activeProfile?.id),
  });

  const myRating = ratingsQuery.data?.myRating ?? null;
  const [score, setScore] = useState<number>(5);
  const [hoverScore, setHoverScore] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [hasSpoiler, setHasSpoiler] = useState(false);
  const [revealedIds, setRevealedIds] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (myRating) {
      setScore(myRating.score);
      setComment(myRating.comment ?? '');
      setHasSpoiler(myRating.hasSpoiler);
    } else {
      setScore(5);
      setComment('');
      setHasSpoiler(false);
    }
  }, [myRating]);

  const saveMutation = useMutation({
    mutationFn: () =>
      ratingsApi.upsert(titleId, {
        score,
        comment: comment.trim() || null,
        hasSpoiler,
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(['titles', titleId, 'ratings', activeProfile?.id], data);
      setFormError(null);
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? err.message : 'No se pudo guardar tu reseña');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => ratingsApi.remove(titleId),
    onSuccess: (data) => {
      queryClient.setQueryData(['titles', titleId, 'ratings', activeProfile?.id], data);
      setScore(5);
      setComment('');
      setHasSpoiler(false);
    },
  });

  const data = ratingsQuery.data;
  const displayScore = hoverScore ?? score;

  return (
    <section className="space-y-6 pt-6 border-t border-brand-azul/40">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-brand-arena">
            Comunidad Privada
          </p>
          <h2 className="font-[var(--font-display)] text-xl font-bold mt-0.5">
            Nota CondorTV y Reseñas
          </h2>
        </div>

        <div className="px-4 py-2.5 rounded-2xl bg-brand-negro-card border border-brand-arena/40 flex items-center gap-3">
          <Star className="w-5 h-5 fill-brand-arena text-brand-arena" />
          {data?.averageScore !== null && data?.averageScore !== undefined ? (
            <div>
              <span className="font-[var(--font-display)] text-lg font-bold text-brand-blanco">
                {data.averageScore.toFixed(1)}
              </span>
              <span className="text-xs font-mono text-brand-gris-light">
                {' '}
                / 5 ({data.totalCount} {data.totalCount === 1 ? 'voto' : 'votos'})
              </span>
            </div>
          ) : (
            <span className="text-xs font-mono text-brand-gris-light">Sin votos todavía</span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="lg:col-span-5 p-5 rounded-2xl bg-brand-negro-card border border-brand-azul/50 space-y-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-brand-blanco">
              {myRating ? 'Tu calificación' : `Calificar como ${activeProfile?.name}`}
            </span>
            {myRating && (
              <button
                type="button"
                onClick={() => deleteMutation.mutate()}
                disabled={deleteMutation.isPending}
                className="text-xs text-rose-300 hover:text-rose-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Borrar
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onMouseEnter={() => setHoverScore(n)}
                onMouseLeave={() => setHoverScore(null)}
                onClick={() => setScore(n)}
                className="p-1 cursor-pointer transition-transform hover:scale-110"
                aria-label={`${n} estrellas`}
              >
                <Star
                  className={`w-6 h-6 transition-colors ${
                    n <= displayScore
                      ? 'fill-brand-arena text-brand-arena'
                      : 'text-brand-gris/60'
                  }`}
                />
              </button>
            ))}
            <span className="ml-2 text-xs font-mono text-brand-arena-light">{score} / 5</span>
          </div>

          <textarea
            rows={3}
            maxLength={500}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Dejá una opinión corta para tus amigos (opcional)..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-brand-negro-surface border border-brand-azul/60 text-sm text-brand-blanco placeholder:text-brand-gris focus:outline-none focus:border-brand-arena resize-none"
          />

          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-brand-gris-light cursor-pointer">
              <input
                type="checkbox"
                checked={hasSpoiler}
                onChange={(e) => setHasSpoiler(e.target.checked)}
                className="accent-[#c29a68]"
              />
              Contiene spoilers
            </label>

            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-brand-arena to-brand-arena-dark text-brand-negro font-semibold text-xs hover:brightness-110 transition cursor-pointer disabled:opacity-50"
            >
              {saveMutation.isPending ? 'Guardando...' : myRating ? 'Actualizar' : 'Publicar'}
            </button>
          </div>

          {formError && <p className="text-xs text-rose-300">{formError}</p>}
        </form>

        {/* Reviews List */}
        <div className="lg:col-span-7 space-y-3">
          {data?.reviews.map((rev) => {
            const isRevealed = revealedIds.includes(rev.id);
            const hideText = rev.hasSpoiler && !isRevealed && Boolean(rev.comment);

            return (
              <div
                key={rev.id}
                className="p-4 rounded-2xl bg-brand-negro-card/80 border border-brand-azul/40 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <ProfileAvatar avatarKey={rev.profileAvatarKey} size="sm" />
                    <div>
                      <span className="text-sm font-semibold text-brand-blanco">
                        {rev.profileName}
                      </span>
                      <span className="ml-2 text-[11px] font-mono text-brand-gris-light">
                        {new Date(rev.updatedAt).toLocaleDateString('es-AR')}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-3.5 h-3.5 ${
                          n <= rev.score ? 'fill-brand-arena text-brand-arena' : 'text-brand-gris/40'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {rev.comment && (
                  <div className="pt-1">
                    {hideText ? (
                      <button
                        type="button"
                        onClick={() => setRevealedIds((prev) => [...prev, rev.id])}
                        className="px-3 py-2 rounded-xl bg-brand-negro-surface border border-brand-arena/40 text-xs font-mono text-brand-arena-light inline-flex items-center gap-2 cursor-pointer hover:border-brand-arena"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Alerta de spoiler · Ver reseña
                      </button>
                    ) : (
                      <div className="space-y-1.5">
                        <p className="text-sm text-brand-gris-light leading-relaxed">
                          {rev.comment}
                        </p>
                        {rev.hasSpoiler && (
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedIds((prev) => prev.filter((id) => id !== rev.id))
                            }
                            className="text-[11px] font-mono text-brand-gris hover:text-brand-arena inline-flex items-center gap-1 cursor-pointer"
                          >
                            <EyeOff className="w-3 h-3" />
                            Ocultar spoiler
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {data && data.reviews.length === 0 && (
            <div className="p-8 rounded-2xl bg-brand-negro-card/50 border border-brand-azul/30 text-center text-xs text-brand-gris-light">
              Nadie calificó este título todavía. ¡Sé el primero en dejar la Nota CondorTV!
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
