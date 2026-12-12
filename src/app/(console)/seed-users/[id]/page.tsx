"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { seedUsers, type SeedUserDetail, type SeedUserInput } from "@/lib/admin";
import { shrinkPhoto } from "@/lib/image";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { SeedUserForm } from "@/components/SeedUserForm";
import { ActionDialog, ErrorBox, Loading, PageHeader } from "@/components/ui";

const toInput = (d: SeedUserDetail): SeedUserInput => ({
  name: d.name ?? "", gender: d.gender, interested_in: d.interested_in, age: d.age, city: d.city, origin: d.origin,
  intent: d.intent, job: d.job, faith: d.faith, bio: d.bio, interests: d.interests, languages: d.languages,
  prompts: d.prompts, looking_in: d.looking_in, verified: d.verified, unlock_price: d.unlock_price,
});

export default function EditSeedUserPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const seed = useLoad(() => seedUsers.get(id), [id]);
  const meta = useLoad(() => seedUsers.list(), []);
  const [saved, setSaved] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Photo changes save at once; keep them here so the details form (and anything typed in it) isn't reset.
  const [photos, setPhotos] = useState<SeedUserDetail["photos"] | null>(null);

  if (seed.error) return <ErrorBox error={seed.error} onRetry={seed.reload} />;
  if (!seed.data || !meta.data) return <Loading />;
  const d = seed.data;
  const shown = photos ?? d.photos;

  async function photoOp(op: () => Promise<SeedUserDetail>) {
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      setPhotos((await op()).photos);
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : String(e));
    } finally {
      setPhotoBusy(false);
    }
  }

  async function add(files: FileList | null) {
    if (!files?.length) return;
    const room = 9 - shown.length;
    for (const f of Array.from(files).slice(0, room)) {
      let blob: Blob;
      try {
        blob = await shrinkPhoto(f);
      } catch (e) {
        setPhotoError(e instanceof Error ? e.message : String(e));
        return;
      }
      await photoOp(() => seedUsers.addPhoto(id, blob));
    }
  }

  function moveTo(i: number, to: number) {
    const order = shown.map((p) => p.index);
    const [x] = order.splice(i, 1);
    order.splice(to, 0, x);
    return photoOp(() => seedUsers.reorderPhotos(id, order));
  }

  return (
    <RequirePerm perm="seed_users.manage">
      <PageHeader
        title={`Edit ${d.name ?? "seed user"}`}
        subtitle={`Seed user ${d.key}. Changes show in the app at once.`}
        actions={
          <div className="row gap-sm">
            <Link className="btn" href={`/users/${d.user_id}`}>User record</Link>
            <button className="btn btn-danger" onClick={() => setConfirmDelete(true)}>Delete</button>
          </div>
        }
      />

      <div className="card stack">
        <h3>Photos <span className="muted small">(1 to 9; the first is the public preview; changes save at once)</span></h3>
        <div className="photo-strip">
          {shown.map((p, i) => (
            <div key={p.url} className="photo-thumb">
              <img src={p.url} alt="" className={i === 0 ? "photo-main" : undefined} />
              <div className="row gap-sm">
                {i === 0 ? <span className="muted small">Main</span> : (
                  <>
                    <button className="btn btn-sm" disabled={photoBusy} onClick={() => moveTo(i, 0)}>Make main</button>
                    <button className="btn btn-sm" disabled={photoBusy} title="Move left" onClick={() => moveTo(i, i - 1)}>←</button>
                  </>
                )}
                {i < shown.length - 1 && <button className="btn btn-sm" disabled={photoBusy} title="Move right" onClick={() => moveTo(i, i + 1)}>→</button>}
                <button className="btn btn-sm btn-danger" disabled={photoBusy || shown.length === 1}
                  title={shown.length === 1 ? "Add another photo before removing the last one" : undefined}
                  onClick={() => photoOp(() => seedUsers.removePhoto(id, p.index))}>Remove</button>
              </div>
            </div>
          ))}
        </div>
        <label className="row gap-sm">
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={photoBusy || shown.length >= 9}
            onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
          {photoBusy && <span className="muted small">Saving…</span>}
        </label>
        {photoError && <ErrorBox error={photoError} />}
      </div>

      {saved && <div className="card ok-box">Saved.</div>}
      <SeedUserForm
        key={d.user_id}
        initial={toInput(d)}
        cities={meta.data.cities}
        submitLabel="Save changes"
        onCancel={() => router.push("/seed-users")}
        onSubmit={async (data) => {
          await seedUsers.update(id, data);
          setSaved(true);
          setTimeout(() => setSaved(false), 3000);
        }}
      />

      <ActionDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} title={`Delete ${d.name}`} danger
        confirmLabel="Delete" reasonRequired={false}
        description="Deletes this seed user with their likes, chats and photos. If they are in the seed users file, importing from the file adds them back."
        onConfirm={async () => { await seedUsers.remove(id); router.push("/seed-users"); }} />
    </RequirePerm>
  );
}
