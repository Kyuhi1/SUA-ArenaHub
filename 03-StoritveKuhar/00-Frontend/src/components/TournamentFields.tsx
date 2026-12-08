import type { Tournament } from '../api'

/** Polja turnirja (ime, število ekip, rok), skupna novemu turnirju in urejanju. */
export function TournamentFields({ t }: { t?: Tournament }) {
  return (
    <>
      <label className="field">Ime turnirja<input name="name" required defaultValue={t?.name} placeholder="npr. FERI Spring Cup" /></label>
      <div className="form-grid">
        <label className="field">Min. ekip<input name="minTeams" type="number" min={2} required defaultValue={t?.minTeams ?? 2} /></label>
        <label className="field">Maks. ekip<input name="maxTeams" type="number" min={2} required defaultValue={t?.maxTeams ?? 8} /></label>
        <label className="field">Rok prijave<input name="deadline" type="date" required defaultValue={t?.registrationDeadline.slice(0, 10)} /></label>
      </div>
    </>
  )
}
