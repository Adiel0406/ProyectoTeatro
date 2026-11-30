import { useEffect, useState, type FormEvent } from "react";
import {
  apiRequest,
  type AccountReservation,
  type UserAccessEvent,
  type UserProfile,
} from "./api.ts";
import type { ToastTone } from "./Toast.tsx";
import {
  filterSafeTextInput,
  validateBoundedText,
} from "./fieldValidation.ts";

function formatProfileDate(value: string) {
  return new Intl.DateTimeFormat("es-BO", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function UserProfilePage({
  onDisplayNameChange,
  notify,
}: {
  onDisplayNameChange: (displayName: string | null) => void;
  notify: (message: string, tone?: ToastTone) => void;
}) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [favoriteQuote, setFavoriteQuote] = useState("");
  const [profileErrors, setProfileErrors] = useState<{
    displayName?: string;
    bio?: string;
    favoriteQuote?: string;
  }>({});
  const [profileTouched, setProfileTouched] = useState<{
    displayName?: boolean;
    bio?: boolean;
    favoriteQuote?: boolean;
  }>({});
  const [reservations, setReservations] = useState<AccountReservation[]>([]);
  const [accessEvents, setAccessEvents] = useState<UserAccessEvent[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reviewSubmittingId, setReviewSubmittingId] = useState("");
  const [reviewComments, setReviewComments] = useState<Record<string, string>>({});
  const [reviewFieldErrors, setReviewFieldErrors] = useState<Record<string, string>>({});
  const [reviewTouched, setReviewTouched] = useState<Record<string, boolean>>({});
  const [reviewError, setReviewError] = useState("");

  useEffect(() => {
    void Promise.all([
      apiRequest<{ user: UserProfile }>("/account/profile"),
      apiRequest<{ reservations: AccountReservation[]; accessEvents: UserAccessEvent[] }>(
        "/account/history",
      ),
    ])
      .then(([{ user }, history]) => {
        setProfile(user);
        setDisplayName(user.displayName ?? "");
        setBio(user.bio ?? "");
        setFavoriteQuote(user.favoriteQuote ?? "");
        setReservations(history.reservations);
        setAccessEvents(history.accessEvents);
      })
      .catch((loadError: unknown) => {
        setError(loadError instanceof Error ? loadError.message : "No se pudo cargar tu perfil.");
      })
      .finally(() => setLoading(false));
  }, []);

  const handleProfileFieldChange = (
    field: "displayName" | "bio" | "favoriteQuote",
    raw: string,
    maxLength: number,
    label: string,
    min: number,
    allowNewlines = false,
  ) => {
    const filtered = filterSafeTextInput(raw, maxLength, { allowNewlines });
    if (field === "displayName") setDisplayName(filtered.value);
    else if (field === "bio") setBio(filtered.value);
    else setFavoriteQuote(filtered.value);

    if (filtered.rejectionReason) {
      setProfileErrors((prev) => ({ ...prev, [field]: filtered.rejectionReason }));
    } else if (profileTouched[field]) {
      setProfileErrors((prev) => ({
        ...prev,
        [field]: validateBoundedText(filtered.value, label, min, maxLength, false),
      }));
    } else {
      setProfileErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!profile) return;

    const displayNameError = validateBoundedText(displayName, "El nombre para mostrar", 2, 80, false);
    const bioError = validateBoundedText(bio, "La biografía", 2, 500, false);
    const quoteError = validateBoundedText(favoriteQuote, "La frase favorita", 2, 160, false);

    setProfileTouched({ displayName: true, bio: true, favoriteQuote: true });
    setProfileErrors({
      displayName: displayNameError,
      bio: bioError,
      favoriteQuote: quoteError,
    });

    if (displayNameError || bioError || quoteError) {
      setError("Revisa las alertas de los campos de tu perfil antes de guardar.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const result = await apiRequest<{ user: UserProfile }>("/account/profile", {
        method: "PATCH",
        body: JSON.stringify({
          displayName: displayName.trim() || null,
          bio: bio.trim() || null,
          favoriteQuote: favoriteQuote.trim() || null,
        }),
      });
      setProfile(result.user);
      setDisplayName(result.user.displayName ?? "");
      setBio(result.user.bio ?? "");
      setFavoriteQuote(result.user.favoriteQuote ?? "");
      onDisplayNameChange(result.user.displayName);
      notify("Tu perfil fue actualizado.");
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "No se pudo guardar tu perfil.";
      setError(message);
      notify(message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleReviewCommentChange = (performanceId: string, raw: string) => {
    const filtered = filterSafeTextInput(raw, 1200, { allowNewlines: true });
    setReviewComments((prev) => ({ ...prev, [performanceId]: filtered.value }));
    if (filtered.rejectionReason) {
      setReviewFieldErrors((prev) => ({ ...prev, [performanceId]: filtered.rejectionReason }));
    } else if (reviewTouched[performanceId]) {
      setReviewFieldErrors((prev) => ({
        ...prev,
        [performanceId]: validateBoundedText(filtered.value, "Tu opinión", 10, 1200, true),
      }));
    } else {
      setReviewFieldErrors((prev) => ({ ...prev, [performanceId]: "" }));
    }
  };

  const submitReview = async (
    event: FormEvent<HTMLFormElement>,
    performanceId: string,
  ) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const comment = reviewComments[performanceId] ?? "";
    const commentError = validateBoundedText(comment, "Tu opinión", 10, 1200, true);
    setReviewTouched((prev) => ({ ...prev, [performanceId]: true }));
    setReviewFieldErrors((prev) => ({ ...prev, [performanceId]: commentError }));

    if (commentError) {
      setReviewError("Corrige tu opinión antes de enviarla.");
      return;
    }

    setReviewSubmittingId(performanceId);
    setReviewError("");
    try {
      const result = await apiRequest<{ review: NonNullable<AccountReservation["performance"]["review"]> }>(
        "/account/reviews",
        {
          method: "POST",
          body: JSON.stringify({
            performanceId,
            rating: Number(formData.get("rating")),
            comment: comment.trim(),
          }),
        },
      );
      setReservations((current) => current.map((reservation) =>
        reservation.performance.id === performanceId
          ? { ...reservation, performance: { ...reservation.performance, review: result.review } }
          : reservation,
      ));
      setReviewComments((prev) => ({ ...prev, [performanceId]: "" }));
      setReviewFieldErrors((prev) => ({ ...prev, [performanceId]: "" }));
      setReviewTouched((prev) => ({ ...prev, [performanceId]: false }));
      form.reset();
      notify("Tu opinión fue enviada de forma privada al equipo del teatro.");
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : "No se pudo enviar la opinión.";
      setReviewError(message);
      notify(message, "error");
    } finally {
      setReviewSubmittingId("");
    }
  };

  const completedPerformances = Array.from(
    reservations.reduce((unique, reservation) => {
      const performanceId = reservation.performance.id;
      if (
        new Date(reservation.performance.endsAt).getTime() <= Date.now() &&
        !unique.has(performanceId)
      ) {
        unique.set(performanceId, reservation);
      }
      return unique;
    }, new Map<string, AccountReservation>()).values(),
  );

  return (
    <section className="profile-page" aria-labelledby="profile-title">
      <header className="account-page__heading">
        <div>
          <p className="eyebrow">
            <span className="eyebrow__rule" />
            Tu espacio{profile?.displayName ? ` · ${profile.displayName}` : ""}
          </p>
          <h1 id="profile-title">Mi <em>perfil.</em></h1>
        </div>
        <a className="button button--small" href="/">Volver al teatro</a>
      </header>
        {loading ? (
          <p className="admin-empty">Cargando perfil e historial...</p>
        ) : profile ? (
          <>
            <p className="profile-identity">
              Cuenta CI {profile.ci} · creada {formatProfileDate(profile.createdAt)}
            </p>
            <section className="admin-section" aria-labelledby="profile-editor-title">
              <h3 id="profile-editor-title" className="profile-section-title">Personaliza tu perfil</h3>
              <form className="admin-form profile-form" noValidate onSubmit={(event) => void saveProfile(event)}>
                <label>
                  Nombre para mostrar
                  <input
                    name="displayName"
                    maxLength={80}
                    value={displayName}
                    aria-invalid={Boolean(profileErrors.displayName)}
                    aria-describedby={profileErrors.displayName ? "profile-display-name-alert" : undefined}
                    onChange={(event) =>
                      handleProfileFieldChange("displayName", event.target.value, 80, "El nombre para mostrar", 2)
                    }
                    onBlur={() => {
                      setProfileTouched((prev) => ({ ...prev, displayName: true }));
                      setProfileErrors((prev) => ({
                        ...prev,
                        displayName: validateBoundedText(displayName, "El nombre para mostrar", 2, 80, false),
                      }));
                    }}
                  />
                  {profileErrors.displayName && (
                    <p id="profile-display-name-alert" className="field-alert" role="alert">
                      {profileErrors.displayName}
                    </p>
                  )}
                </label>
                <label className="admin-form__wide">
                  Sobre mí
                  <textarea
                    name="bio"
                    maxLength={500}
                    rows={3}
                    value={bio}
                    aria-invalid={Boolean(profileErrors.bio)}
                    aria-describedby={profileErrors.bio ? "profile-bio-alert" : undefined}
                    onChange={(event) =>
                      handleProfileFieldChange("bio", event.target.value, 500, "La biografía", 2, true)
                    }
                    onBlur={() => {
                      setProfileTouched((prev) => ({ ...prev, bio: true }));
                      setProfileErrors((prev) => ({
                        ...prev,
                        bio: validateBoundedText(bio, "La biografía", 2, 500, false),
                      }));
                    }}
                  />
                  {profileErrors.bio && (
                    <p id="profile-bio-alert" className="field-alert" role="alert">
                      {profileErrors.bio}
                    </p>
                  )}
                </label>
                <label className="admin-form__wide">
                  Frase favorita
                  <input
                    name="favoriteQuote"
                    maxLength={160}
                    value={favoriteQuote}
                    aria-invalid={Boolean(profileErrors.favoriteQuote)}
                    aria-describedby={profileErrors.favoriteQuote ? "profile-quote-alert" : undefined}
                    onChange={(event) =>
                      handleProfileFieldChange("favoriteQuote", event.target.value, 160, "La frase favorita", 2)
                    }
                    onBlur={() => {
                      setProfileTouched((prev) => ({ ...prev, favoriteQuote: true }));
                      setProfileErrors((prev) => ({
                        ...prev,
                        favoriteQuote: validateBoundedText(favoriteQuote, "La frase favorita", 2, 160, false),
                      }));
                    }}
                  />
                  {profileErrors.favoriteQuote && (
                    <p id="profile-quote-alert" className="field-alert" role="alert">
                      {profileErrors.favoriteQuote}
                    </p>
                  )}
                </label>
                <button className="button button--gold" type="submit" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar perfil"}
                </button>
              </form>
            </section>
            <section className="admin-section" aria-labelledby="profile-reservations-title">
              <h3 id="profile-reservations-title" className="profile-section-title">Mi historial de funciones</h3>
              {reservations.length === 0 ? (
                <p className="admin-empty">Las reservas realizadas con tu sesión aparecerán aquí.</p>
              ) : (
                <div className="profile-history">
                  {reservations.map((reservation) => (
                    <article className="profile-history__item" key={reservation.id}>
                      <div>
                        <strong>{reservation.performance.show.title}</strong>
                        <span>{formatProfileDate(reservation.performance.startsAt)} · Butacas {reservation.seatCodes.join(", ")}</span>
                        <small>Reserva {reservation.confirmationCode} · creada {formatProfileDate(reservation.createdAt)}</small>
                      </div>
                      <strong>Bs {reservation.totalAmount}</strong>
                    </article>
                  ))}
                </div>
              )}
            </section>
            <section className="admin-section" aria-labelledby="profile-access-title">
              <h3 id="profile-access-title" className="profile-section-title">Actividad de la cuenta</h3>
              {accessEvents.length === 0 ? (
                <p className="admin-empty">Todavía no hay actividad registrada.</p>
              ) : (
                <ul className="profile-access-list">
                  {accessEvents.map((item) => (
                    <li key={item.id}>
                      {item.type === "LOGIN" ? "Inicio de sesión" : "Cuenta creada"}
                      <time dateTime={item.createdAt}>{formatProfileDate(item.createdAt)}</time>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="admin-section" aria-labelledby="profile-reviews-title">
              <h3 id="profile-reviews-title" className="profile-section-title">Opiniones de funciones finalizadas</h3>
              <p className="profile-identity">Solo el equipo administrador podrá leer tus opiniones.</p>
              {completedPerformances.length === 0 ? (
                <p className="admin-empty">Cuando termine una función que reservaste, podrás compartir tu opinión aquí.</p>
              ) : (
                <div className="profile-history">
                  {completedPerformances.map((reservation) => (
                    <article className="profile-review" key={reservation.performance.id}>
                      <div>
                        <strong>{reservation.performance.show.title}</strong>
                        <span>{formatProfileDate(reservation.performance.startsAt)}</span>
                      </div>
                      {reservation.performance.review ? (
                        <div className="profile-review__submitted" role="status">
                          <strong>Tu valoración: {reservation.performance.review.rating}/5</strong>
                          <p>{reservation.performance.review.comment}</p>
                          <small>Enviada {formatProfileDate(reservation.performance.review.createdAt)}</small>
                        </div>
                      ) : (
                        <form
                          className="admin-form profile-review__form"
                          noValidate
                          onSubmit={(event) => void submitReview(event, reservation.performance.id)}
                        >
                          <label>
                            Valoración
                            <select name="rating" defaultValue="5">
                              {[5, 4, 3, 2, 1].map((rating) => (
                                <option value={rating} key={rating}>{rating} de 5</option>
                              ))}
                            </select>
                          </label>
                          <label className="admin-form__wide">
                            Tu opinión
                            <textarea
                              name="comment"
                              minLength={10}
                              maxLength={1200}
                              rows={3}
                              required
                              value={reviewComments[reservation.performance.id] ?? ""}
                              aria-invalid={Boolean(reviewFieldErrors[reservation.performance.id])}
                              onChange={(event) =>
                                handleReviewCommentChange(reservation.performance.id, event.target.value)
                              }
                              onBlur={() => {
                                const pid = reservation.performance.id;
                                setReviewTouched((prev) => ({ ...prev, [pid]: true }));
                                setReviewFieldErrors((prev) => ({
                                  ...prev,
                                  [pid]: validateBoundedText(reviewComments[pid] ?? "", "Tu opinión", 10, 1200, true),
                                }));
                              }}
                            />
                            {reviewFieldErrors[reservation.performance.id] && (
                              <p className="field-alert" role="alert">
                                {reviewFieldErrors[reservation.performance.id]}
                              </p>
                            )}
                          </label>
                          {reviewError && <p className="form-feedback admin-form__wide" role="alert">{reviewError}</p>}
                          <button
                            className="button button--gold"
                            type="submit"
                            disabled={reviewSubmittingId === reservation.performance.id}
                          >
                            {reviewSubmittingId === reservation.performance.id ? "Enviando..." : "Enviar opinión"}
                          </button>
                        </form>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : (
          <p className="form-feedback" role="alert">{error || "No se pudo cargar tu perfil."}</p>
        )}
        {error && profile && <p className="form-feedback" role="alert">{error}</p>}
    </section>
  );
}
